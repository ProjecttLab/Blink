using System.Media;
using WinTimer=System.Windows.Forms.Timer;

namespace Blink;

internal sealed class Notifications : IDisposable
{
    readonly AlertList real=new(),preview=new();
    readonly AlertOrb orb=new();
    readonly AlertCard card=new();
    readonly Cadence cadence=new();
    readonly WinTimer clock=new(){Interval=32};
    readonly AlertLog log;
    readonly Action<Letter,bool> open;
    readonly Action persist;
    readonly Action ring;
    bool demo;
    long next,started=-5000;
    AlertList Active=>demo?preview:real;
    public int Count=>real.Count;
    public string? CurrentKey=>Active.Current?.Mail.Key;
    public bool Showing=>orb.Visible;
    public bool Expanded=>card.Visible;
    public Notifications(AlertLog log,Action<Letter,bool> open,Action persist,Action? ring=null){
        this.log=log;this.open=open;this.persist=persist;
        this.ring=ring??(()=>SystemSounds.Asterisk.Play());
        orb.Toggle=Toggle;
        card.Collapse=Collapse;
        card.Navigate=Jump;
        card.Take=Take;
        clock.Tick+=(_,_)=>Tick(Environment.TickCount64);
    }
    public void Reconcile(IEnumerable<Letter> tracked,HashSet<string> incoming){
        real.Reconcile(tracked.Where(log.Waiting));
        if(incoming.Count>0&&demo)EndPreview();
        foreach(var a in real.Entries.Where(a=>incoming.Contains(a.Mail.Key)))
            cadence.Enqueue(a.Mail.Key,a.Level);
        Paint();
    }
    void Paint(){
        if(Active.Count==0&&demo)EndPreview();
        if(Active.Current is not {} selected){
            orb.Hide();card.Hide();clock.Stop();cadence.Clear();next=0;return;
        }
        orb.Total=Active.Count;
        orb.AccessibleName=$"Blink, {Active.Count} pending notifications";
        if(!clock.Enabled)orb.Level=selected.Level;
        orb.Place((Screen.PrimaryScreen??Screen.AllScreens[0]).WorkingArea,orb.DeviceDpi);
        if(!orb.Visible)orb.Show();
        orb.Invalidate();
        if(card.Visible)card.ShowItem(Active,orb,demo);
        if(!clock.Enabled)Tick(Environment.TickCount64);
    }
    internal void Tick(long now){
        if(now>=next){
            var beat=cadence.Next(Active.Contains);
            if(beat==null){
                clock.Stop();orb.Glow=0;
                if(Active.Current!=null)orb.Level=Active.Current.Level;
                orb.Invalidate();next=0;return;
            }
            started=now;next=now+(beat.Value.End?1850:1150);
            orb.Level=beat.Value.Level;
            if(log.Sound){try{ring();}catch(Exception){/* A muted or missing output device must not block the alert. */}}
            clock.Start();
        }
        double t=Math.Clamp((now-started)/920d,0,1);
        orb.Glow=(float)Math.Sin(Math.PI*t);orb.Invalidate();
    }
    public void Jump(int index){Active.Jump(index);Paint();}
    public void Toggle(){
        if(card.Visible){Collapse();return;}
        if(Active.Count>0)card.ShowItem(Active,orb,demo);
    }
    public void Expand(){
        if(!card.Visible)Toggle();
        if(card.Visible)card.Activate();
    }
    public void Collapse(){card.Hide();}
    public void Take(bool read){
        bool example=demo;
        var item=Active.Take();
        if(item==null)return;
        if(!example){log.Dismiss(item.Mail);persist();}
        if(read)card.Hide();
        Paint();
        if(read)open(item.Mail,example);
    }
    public void TestPreview(){
        if(demo){EndPreview();Paint();return;}
        if(real.Count>0){Expand();return;}
        demo=true;
        preview.Reconcile(Examples());
        foreach(var a in preview.Entries)cadence.Enqueue(a.Mail.Key,a.Level);
        Paint();
    }
    void EndPreview(){
        demo=false;card.Hide();clock.Stop();cadence.Clear();next=0;orb.Glow=0;
        preview.Reconcile([]);
    }
    public static Letter[] Examples(){
        string[] subjects=["Weekly newsletter","Placement interview","Urgent security alert","Workshop reminder","Monthly digest"];
        string[] senders=["Dev Club","Placement Cell","Account security","Training Team","Campus News"];
        string[] bodies=["Here are the selected projects from this week. The next issue arrives on Friday.",
            "Your interview is scheduled for Friday at 10 AM. Please confirm your availability.",
            "A new sign-in was detected. Review your recent account activity now.",
            "The Python workshop starts on Saturday at 9 AM. Bring your laptop.",
            "Explore this month’s club activities, events and photos."];
        return Enumerable.Range(0,5).Select(i=>new Letter("sample@example.com/1/"+(i+1),senders[i],"demo@example.com","sample@example.com",
            subjects[i],DateTimeOffset.Now.AddMinutes(i-5).ToUnixTimeMilliseconds(),bodies[i],"",true,false,[])).ToArray();
    }
    public void CheckButtons()=>card.CheckButtons();
    public void Dispose(){
        clock.Stop();clock.Dispose();orb.Dispose();card.Dispose();
    }
}
