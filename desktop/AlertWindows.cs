using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Media;
using WinTimer=System.Windows.Forms.Timer;

namespace Blink;

internal static class AlertColors
{
    public static readonly Color Ink=Color.FromArgb(26,28,46);
    public static readonly Color Soft=Color.FromArgb(179,187,212);
    public static Color For(Priority level)=>level switch{
        Priority.High=>Color.FromArgb(255,117,134),
        Priority.Medium=>Color.FromArgb(255,193,88),
        _=>Color.FromArgb(92,226,194)
    };
    public static void Round(Form f,int radius){
        using var curve=new GraphicsPath();
        if(radius==0)curve.AddEllipse(f.ClientRectangle);
        else curve.AddRoundedRectangle(new Rectangle(0,0,f.Width,f.Height),new Size(radius,radius));
        var old=f.Region;f.Region=new Region(curve);old?.Dispose();
    }
}

// Visible without moving keyboard focus away from the foreground application.
internal sealed class AlertOrb:Form
{
    public Priority Level=Priority.Low;
    public int Total;
    public float Glow;
    public Action? Toggle;
    protected override bool ShowWithoutActivation=>true;
    protected override CreateParams CreateParams {
        get {var p=base.CreateParams;p.ExStyle|=0x08000000|0x80;return p;}
    }
    public AlertOrb(){
        FormBorderStyle=FormBorderStyle.None;ShowInTaskbar=false;TopMost=true;
        StartPosition=FormStartPosition.Manual;DoubleBuffered=true;AutoScaleMode=AutoScaleMode.None;
        Cursor=Cursors.Hand;AccessibleName="Blink notifications";AccessibleRole=AccessibleRole.PushButton;
        BackColor=AlertColors.Ink;
        MouseUp+=(_,e)=>{if(e.Button==MouseButtons.Left)Toggle?.Invoke();};
        SizeChanged+=(_,_)=>AlertColors.Round(this,0);
    }
    public void Place(Rectangle area,int dpi){
        int size=(int)Math.Round(76*dpi/96d);
        Bounds=new Rectangle(area.Right-size-18,area.Bottom-size-18,size,size);
    }
    protected override void OnPaint(PaintEventArgs e){
        var g=e.Graphics;
        g.SmoothingMode=SmoothingMode.AntiAlias;g.TextRenderingHint=TextRenderingHint.AntiAliasGridFit;
        g.ScaleTransform(ClientSize.Width/76f,ClientSize.Height/76f);
        var c=AlertColors.For(Level);
        for(int i=10;i>0;i--){
            float radius=26+i;
            using var brush=new SolidBrush(Color.FromArgb((int)(7+Glow*(14+3*(10-i))),c));
            g.FillEllipse(brush,38-radius,38-radius,radius*2,radius*2);
        }
        using var body=new SolidBrush(AlertColors.Ink);g.FillEllipse(body,10,10,56,56);
        using var ring=new Pen(c,2+2*Glow);g.DrawEllipse(ring,10,10,56,56);
        using var wave=new Pen(Color.FromArgb((int)(155*Glow),c),1.7f);
        float inset=10-7*Glow;g.DrawEllipse(wave,inset,inset,76-2*inset,76-2*inset);
        using var envelope=new GraphicsPath();
        envelope.AddRoundedRectangle(new Rectangle(23,29,30,21),new Size(4,4));
        g.FillPath(Brushes.White,envelope);
        using var line=new Pen(AlertColors.Ink,2.1f){LineJoin=LineJoin.Round};
        g.DrawLines(line,new PointF[]{new(22,31),new(38,42),new(54,31)});
        using var badge=new SolidBrush(c);
        g.FillEllipse(body,43,10,23,23);g.FillEllipse(badge,45,12,19,19);
        using var font=new Font("Segoe UI",Total>=100?8:11,FontStyle.Bold,GraphicsUnit.Pixel);
        using var center=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center};
        g.DrawString(Total>99?"99+":Total.ToString(),font,body,new RectangleF(44,10.5f,21,21),center);
    }
}

internal sealed class AlertCard:Form
{
    static Color Dim=>AlertColors.Soft;
    readonly Label heading,priority,who,subject,summary,account;
    readonly Button prev,next,open,skip,minimize;
    readonly Button[] numbers=new Button[5];
    public Action<int>? Navigate;
    public Action<bool>? Take;
    public Action? Collapse;
    int start,index;
    static readonly Color surface=Color.FromArgb(45,49,73);
    public AlertCard(){
        FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;
        ShowInTaskbar=false;TopMost=true;AutoScaleMode=AutoScaleMode.None;DoubleBuffered=true;
        BackColor=AlertColors.Ink;KeyPreview=true;Text="Blink notification summary";
        int px(int x)=>(int)Math.Round(x*DeviceDpi/96d);
        Label TextAt(int y,int h,int pt,bool bold,Color color){
            var label=new Label{AutoEllipsis=true,TextAlign=ContentAlignment.MiddleLeft,UseMnemonic=false,
                ForeColor=color,Font=new Font("Segoe UI",pt,bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel),
                Bounds=new Rectangle(22,y,364,h),BackColor=Color.Transparent};
            Controls.Add(label);return label;
        }
        Button Btn(string caption,int x,int y,int w,int h,Action act){
            var b=new Button{Text=caption,Bounds=new Rectangle(x,y,w,h),FlatStyle=FlatStyle.Flat,
                Font=new Font("Segoe UI",13,FontStyle.Bold,GraphicsUnit.Pixel),Cursor=Cursors.Hand,
                BackColor=surface,ForeColor=Color.White,UseVisualStyleBackColor=false};
            b.FlatAppearance.BorderSize=0;b.Click+=(_,_)=>act();
            Controls.Add(b);return b;
        }
        ClientSize=new Size(408,378);
        heading=TextAt(14,25,12,true,Dim);heading.Width=218;
        priority=TextAt(14,25,13,true,Color.White);priority.Left=222;priority.Width=121;
        priority.TextAlign=ContentAlignment.MiddleRight;
        minimize=Btn("—",354,11,32,30,()=>Collapse?.Invoke());
        minimize.AccessibleName="Collapse to icon";
        who=TextAt(50,24,15,true,Color.White);
        account=TextAt(75,21,12,false,Dim);
        subject=TextAt(103,50,19,true,Color.White);
        summary=TextAt(158,85,14,false,Color.FromArgb(222,225,241));
        summary.TextAlign=ContentAlignment.TopLeft;
        prev=Btn("‹",22,253,38,36,()=>Navigate?.Invoke(index-1));prev.AccessibleName="Previous email";
        for(int i=0;i<numbers.Length;i++){
            int k=i;numbers[i]=Btn("",70+54*i,253,48,36,()=>Navigate?.Invoke(start+k));
        }
        next=Btn("Next",343-6,253,49,36,()=>Navigate?.Invoke(index+1));
        skip=Btn("Skip",22,310,102,44,()=>Take?.Invoke(false));
        open=Btn("Open email",135,310,251,44,()=>Take?.Invoke(true));open.BackColor=Color.FromArgb(101,82,229);
        KeyDown+=(_,e)=>{
            switch(e.KeyCode){
                case Keys.Escape:Collapse?.Invoke();break;
                case Keys.Left:Navigate?.Invoke(index-1);break;
                case Keys.Right:Navigate?.Invoke(index+1);break;
                default:
                    if((int)e.KeyCode<(int)Keys.D1||(int)e.KeyCode>(int)Keys.D5)return;
                    Navigate?.Invoke(start+(int)e.KeyCode-(int)Keys.D1);break;
            }
            e.SuppressKeyPress=true;
        };
        FormClosing+=(_,e)=>{if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Collapse?.Invoke();}};
        float scale=px(96)/96f;
        if(scale!=1){
            Scale(new SizeF(scale,scale));
            foreach(Control control in Controls)control.Font=new Font("Segoe UI",control.Font.Size*scale,control.Font.Style,GraphicsUnit.Pixel);
        }
        AlertColors.Round(this,px(19));
    }
    public void ShowItem(AlertList list,AlertOrb orb,bool example){
        if(list.Current is not {} a)return;
        index=list.Index;int count=list.Count;
        heading.Text=(example?"SAMPLE  ":"BLINK  ")+$"•  {index+1} of {count}";
        priority.Text=a.Level+" priority";priority.ForeColor=AlertColors.For(a.Level);
        who.Text=Alert.Clean(a.Mail.Sender);
        var date=DateTimeOffset.FromUnixTimeMilliseconds(a.Mail.At).ToLocalTime();
        account.Text=$"{a.Mail.Account}   ·   {date:dd MMM, h:mm tt}";
        subject.Text=a.Title;summary.Text=a.Summary;
        start=Math.Min(index/5*5,Math.Max(0,count-5));
        for(int i=0;i<5;i++){
            int n=start+i;
            numbers[i].Text=(n+1).ToString();numbers[i].Visible=n<count;
            numbers[i].BackColor=n==index?AlertColors.For(a.Level):surface;
            numbers[i].ForeColor=n==index?AlertColors.Ink:Color.White;
        }
        prev.Enabled=index>0;next.Enabled=index<count-1;
        var area=Screen.FromControl(orb).WorkingArea;
        Location=new Point(Math.Max(area.Left,orb.Right-Width),Math.Max(area.Top,orb.Top-Height-8));
        if(!Visible)Show();
    }
    public void CheckButtons(){
        numbers[2].PerformClick();next.PerformClick();skip.PerformClick();
    }
}
