using System.Globalization;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;
using MimeKit.Text;

namespace Blink;

internal enum Priority { Low=1, Medium=2, High=3 }
internal sealed record Alert(Letter Mail,Priority Level,string Summary)
{
    // A portable, local extractive summary. No remote model or link fetching.
    static Regex Rule(string pattern)=>new(pattern,RegexOptions.IgnoreCase|RegexOptions.CultureInvariant|RegexOptions.NonBacktracking);
    static readonly Regex Urgent=Rule(@"\b(urgent(ly)?|immediate(ly)?|action required|final (notice|reminder|call)|overdue|past due|security alert|suspicious|unusual (activity|sign.in)|unauthori[sz]ed|new sign.in|otp|one.time (password|code)|verification code|sign.in code|login code|payment failed|failed payment|account (locked|suspended)|interview (today|tomorrow)|last chance to apply|due (today|tomorrow)|expires? (today|tomorrow)|by (today|tomorrow))\b");
    static readonly Regex Important=Rule(@"\b(placement|intern(ship)?s?|interview|shortlist(ed)?|assessment|exam(s|ination)?|scholarship|offer letter|registration|deadline|application|invoice|bill|payment|tuition|meeting|invitation|invited|reminder|respond|reply|confirm|approve|attendance|assignment|schedule(d)?|action needed|due|please (review|submit|complete|send|update)|refund|transaction)\b");
    static readonly Regex Routine=Rule(@"\b(newsletter|digest|% off|sale|coupon|weekly update|special offer|limited.time offer|deals|clearance|new arrivals|recommended for you|unsubscribe)\b");
    static readonly Regex Omit=Rule(@"^(hi|hello|dear|hey)\b.{0,32}[,!]$|^(unsubscribe|privacy policy|view (this )?(email )?in (your )?browser|manage preferences|sent from|copyright|regards|best regards|thank you[,]?$|thanks[,]?$)|^https?://\S+$");
    static readonly Regex Quoted=Rule(@"^(>|on .{1,180} wrote:|[- ]+original message|[- ]+forwarded message)");
    static readonly Regex Dates=Rule(@"\b(today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day|[0-9]{1,2}(:\d\d)?\s*(am|pm)|\d\d?[/.-]\d\d?[/.-]\d{2,4})\b");
    static readonly Regex Noise=Rule(@"https?://\S+|[\p{Cf}\p{Cc}]|[\s\u00a0]+");
    static readonly Regex Code=Rule(@"\b(\d{4,8}|\d{3} \d{3})\b");
    static readonly Regex TimeCritical=Rule(@"\b(deadline|submit|respond|payment|confirm|complete|registration closes|interview|join|exam|apply)\b");
    internal static string Clean(string s)=>Noise.Replace(s," ").Trim();
    internal static string Short(string s,int n){
        if(s.Length<=n)return s;
        int end=s.LastIndexOf(' ',n);if(end<n*2/3)end=n;
        if(char.IsHighSurrogate(s[end-1]))end--;
        return s[..end].TrimEnd()+"…";
    }
    public static Alert From(Letter item){
        string body=item.Body;
        if(string.IsNullOrWhiteSpace(body)&&item.Html.Length>0){
            try{body=new HtmlToText().Convert(item.Html);}catch{body="";}
        }
        var subject=Clean(item.Subject);
        var lines=new List<string>();
        foreach(string part in Regex.Split(body[..Math.Min(body.Length,12000)],@"[\r\n]+|(?<=[.?!])\s+")){
            var s=Clean(part);
            if(Quoted.IsMatch(s))break;
            if(s.Length<4||Omit.IsMatch(s))continue;
            lines.Add(s);if(lines.Count>=24)break;
        }
        string lead=subject+" "+string.Join(" ",lines.Take(6));
        var level=Priority.Medium;
        if(Urgent.IsMatch(subject))level=Priority.High;
        else if(Routine.IsMatch(subject)&&!Important.IsMatch(subject))level=Priority.Low;
        else if(Urgent.IsMatch(lead)||(TimeCritical.IsMatch(lead)&&Regex.IsMatch(lead,@"\b(today|tomorrow)\b",RegexOptions.IgnoreCase)))level=Priority.High;
        else if(Important.IsMatch(lead)||item.Starred)level=Priority.Medium;
        else if(Routine.IsMatch(lead)||item.Address.Contains("no-reply",StringComparison.OrdinalIgnoreCase))level=Priority.Low;
        var best=lines.Distinct(StringComparer.OrdinalIgnoreCase)
            .Select((s,index)=>new{Text=s,Index=index,Score=(Urgent.IsMatch(s)?8:0)+(Important.IsMatch(s)?4:0)+(Dates.IsMatch(s)?4:0)+(s.Length>=16?2:0)+(index==0?1:0)})
            .OrderByDescending(x=>x.Score).Take(2).OrderBy(x=>x.Index).ToArray();
        string summary=best.Length==0?"Open the email to see the full message.":string.Join("  ",best.Select(x=>Short(x.Text,best.Length==1?165:86)));
        if(Regex.IsMatch(lead,@"\b(otp|passcode|code|one.time password)\b",RegexOptions.IgnoreCase))
            summary=Code.Replace(summary,"••••••");
        return new(item,level,Short(summary,170));
    }
    public string Title=>Code.Replace(Clean(Mail.Subject),"••••••");
}

internal sealed record MailMark(uint Generation,uint Last,uint[] Pending);
internal sealed class AlertLog
{
    public Dictionary<string,MailMark> Accounts {get;init;}=new();
    public bool Sound {get;set;}=true;
    public static string Key(string address,uint generation,uint uid)=>$"{address}/{generation}/{uid}";
    public static uint Id(Letter m)=>uint.Parse(m.Key[(m.Key.LastIndexOf('/')+1)..],CultureInfo.InvariantCulture);
    public MailMark? For(string address)=>Accounts.GetValueOrDefault(address);
    public bool Waiting(Letter letter)=>For(letter.Account) is { } state&&
        letter.Key==Key(letter.Account,state.Generation,Id(letter))&&state.Pending.Contains(Id(letter));
    public HashSet<string> Merge(string account,uint generation,uint newest,IEnumerable<Letter> letters){
        var before=For(account);
        bool same=before!=null&&before.Generation==generation;
        var pending=new List<uint>();var added=new HashSet<string>();
        if(same){
            newest=Math.Max(before!.Last,newest);
            foreach(var m in letters.Where(x=>x.Unread&&x.Account==account)){
                uint uid=Id(m);
                if(uid>before.Last&&uid<=newest)added.Add(m.Key);
                if((uid>before.Last&&uid<=newest)||before.Pending.Contains(uid))pending.Add(uid);
            }
        }
        Accounts[account]=new(generation,newest,pending.Distinct().ToArray());
        return added;
    }
    public void Dismiss(Letter m){
        if(For(m.Account) is {} mark&&Waiting(m))
            Accounts[m.Account]=mark with{Pending=mark.Pending.Where(id=>id!=Id(m)).ToArray()};
    }
    public static AlertLog Load(string folder){
        var file=Path.Combine(folder,"alerts.dat");
        if(!File.Exists(file))return new();
        try{
            var data=ProtectedData.Unprotect(File.ReadAllBytes(file),null,DataProtectionScope.CurrentUser);
            return JsonSerializer.Deserialize<AlertLog>(data)??new();
        }catch(Exception){return new();}
    }
    public void Save(string folder){
        string path=Path.Combine(folder,"alerts.dat");
        byte[] data=JsonSerializer.SerializeToUtf8Bytes(this);
        File.WriteAllBytes(path+".tmp",ProtectedData.Protect(data,null,DataProtectionScope.CurrentUser));
        File.Move(path+".tmp",path,true);
    }
}

internal sealed class AlertList
{
    readonly List<Alert> items=[];
    public int Count=>items.Count;
    public int Index {get;private set;}
    public Alert? Current=>Count==0?null:items[Index];
    public bool Contains(string key)=>items.Any(x=>x.Mail.Key==key);
    public void Reconcile(IEnumerable<Letter> waiting,Func<Letter,Alert>? make=null){
        var keep=Current?.Mail.Key;
        var source=waiting.DistinctBy(m=>m.Key).ToDictionary(m=>m.Key);
        items.RemoveAll(a=>!source.ContainsKey(a.Mail.Key));
        foreach(var mail in source.Values.Where(m=>!Contains(m.Key)).OrderBy(m=>m.At))
            items.Add((make??Alert.From)(mail));
        int i=items.FindIndex(a=>a.Mail.Key==keep);
        Index=i>=0?i:Math.Max(0,Math.Min(Index,Count-1));
    }
    public void Jump(int index){if(index>=0&&index<Count)Index=index;}
    public Alert? Take(){
        if(Current is not {} alert)return null;
        items.RemoveAt(Index);
        Index=Math.Max(0,Math.Min(Index,Count-1));
        return alert;
    }
    public IEnumerable<Alert> Entries=>items;
}

// The pulse and Windows sound share a single clock. Separate batches by a longer pause.
internal sealed class Cadence
{
    readonly Queue<(string Key,Priority Level,bool End)> beats=new();
    public void Enqueue(string key,Priority priority){
        for(int i=1;i<=(int)priority;i++)beats.Enqueue((key,priority,i==(int)priority));
    }
    public (string Key,Priority Level,bool End)? Next(Func<string,bool> keep){
        while(beats.TryDequeue(out var beat))if(keep(beat.Key))return beat;
        return null;
    }
    public void Clear()=>beats.Clear();
}
