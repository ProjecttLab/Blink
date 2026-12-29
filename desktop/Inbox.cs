using System.Net.Mail;
using System.Security.Cryptography;
using System.Text.Json;
using MailKit;
using MailKit.Net.Imap;
using MailKit.Security;
using MailKit.Search;
using MimeKit;

namespace Blink;

internal sealed record Login(string Address, string Secret);
internal sealed record Letter(string Key, string Sender, string Address, string Account,
    string Subject, long At, string Body, string Html, bool Unread, bool Starred, string[] Attachments);
internal sealed class AccountStore(string folder)
{
    private readonly string file = Path.Combine(folder,"accounts.dat");
    public List<Login> Read()
    {
        if(!File.Exists(file))return [];
        byte[] data=ProtectedData.Unprotect(File.ReadAllBytes(file),null,DataProtectionScope.CurrentUser);
        try { return JsonSerializer.Deserialize<List<Login>>(data) ?? []; }
        finally { CryptographicOperations.ZeroMemory(data); }
    }
    public void Save(List<Login> logins)
    {
        if(logins.Count==0){File.Delete(file);return;}
        byte[] data=JsonSerializer.SerializeToUtf8Bytes(logins);
        try
        {
            Directory.CreateDirectory(folder);
            File.WriteAllBytes(file+".tmp",ProtectedData.Protect(data,null,DataProtectionScope.CurrentUser));
            File.Move(file+".tmp",file,true);
        }
        finally { CryptographicOperations.ZeroMemory(data); }
    }
}

internal sealed class Inbox(Login login)
{
    public Login Login { get; }=login;
    public List<Letter> Items { get; private set; }=[];
    public string Status { get; private set; }="Waiting for sync";
    public uint Generation {get;private set;}
    public uint Highest {get;private set;}
    public bool Synced {get;private set;}
    public List<Letter> Tracked {get;private set;}=[];
    public bool Ready { get; private set; }
    public static bool ValidAddress(string input) =>
        input.Length<=254 && MailAddress.TryCreate(input,out var addr) &&
        addr.Address==input && !string.IsNullOrWhiteSpace(addr.Host) && addr.Host.Contains('.');

    public async Task Refresh(CancellationToken stop,MailMark? mark=null)
    {
        Synced=false;
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(stop);
        timeout.CancelAfter(TimeSpan.FromSeconds(70));
        var ct=timeout.Token;
        try
        {
            using var client=new ImapClient { Timeout=20000 };
            await client.ConnectAsync("imap.gmail.com",993,SecureSocketOptions.SslOnConnect,ct);
            await client.AuthenticateAsync(Login.Address,Login.Secret,ct);
            var inbox=client.Inbox;
            await inbox.OpenAsync(FolderAccess.ReadOnly,ct);
            var previous=Tracked.ToDictionary(x=>x.Key);
            var messages=new List<Letter>();
            uint? pageEnd=null;
            uint max=0;
            if(inbox.Count>0)
            {
                var parts=MessageSummaryItems.UniqueId|MessageSummaryItems.Envelope|
                        MessageSummaryItems.InternalDate|MessageSummaryItems.Flags|MessageSummaryItems.BodyStructure;
                var summaries=await inbox.FetchAsync(Math.Max(0,inbox.Count-25),-1,parts,ct);
                var all=summaries.Where(m=>m.UniqueId.IsValid).ToDictionary(m=>m.UniqueId.Id);
                // Recover missed messages by IMAP UID, independent of the clock or sender date.
                if(mark!=null&&mark.Generation==inbox.UidValidity){
                    var extra=mark.Pending.ToHashSet();
                    if(all.Count>0&&all.Keys.Min()>mark.Last&&mark.Last<uint.MaxValue){
                        var range=new UniqueIdRange(new UniqueId(mark.Last+1),UniqueId.MaxValue);
                        var missed=await inbox.SearchAsync(SearchQuery.Uids(range).And(SearchQuery.NotSeen),ct);
                        var ids=missed.Where(uid=>uid.Id>mark.Last).OrderBy(uid=>uid.Id).ToArray();
                        if(ids.Length>75)pageEnd=ids[74].Id;
                        foreach(var uid in ids.Take(75))extra.Add(uid.Id);
                    }
                    var missing=extra.Where(x=>x>0&&!all.ContainsKey(x)).Select(x=>new UniqueId(x)).ToArray();
                    if(missing.Length>0)
                        foreach(var row in await inbox.FetchAsync(missing,parts,ct))
                            if(row.UniqueId.IsValid)all[row.UniqueId.Id]=row;
                }
                foreach(var m in all.Values.OrderByDescending(x=>x.UniqueId.Id))
                {
                    if(m.Envelope==null||!m.UniqueId.IsValid)continue;
                    string key=$"{Login.Address}/{inbox.UidValidity}/{m.UniqueId.Id}";
                    var from=m.Envelope.From?.Mailboxes.FirstOrDefault();
                    var date=m.Envelope.Date??m.InternalDate??DateTimeOffset.UtcNow;
                    bool unread=!(m.Flags??MessageFlags.None).HasFlag(MessageFlags.Seen);
                    bool starred=(m.Flags??MessageFlags.None).HasFlag(MessageFlags.Flagged);
                    if(previous.TryGetValue(key,out var row))
                        messages.Add(row with {Unread=unread,Starred=starred});
                    else
                    {
                        var part=m.TextBody??m.HtmlBody;
                        string plain="",html="";
                        if(part!=null&&part.Octets<=1024*1024)
                        {
                            try
                            {
                                using var content=await inbox.GetBodyPartAsync(m.UniqueId,part,ct);
                                if(content is TextPart text)
                                {
                                    if(text.IsHtml)html=text.Text;else plain=text.Text;
                                }
                            }
                            catch(MessageNotFoundException){continue;}
                            catch(FormatException){plain="This message could not be decoded. Open it in Gmail.";}
                        }
                        else if(part!=null)plain="The message text is larger than 1 MB. Open it in Gmail for the full email.";
                        var filenames=m.Attachments.Select(a=>a.ContentDisposition?.FileName??a.ContentType?.Name??"Attachment").Take(50).ToArray();
                        messages.Add(new(key,from?.Name??from?.Address??"Unknown sender",from?.Address??"",
                            Login.Address,m.Envelope.Subject??"(No subject)",date.ToUnixTimeMilliseconds(),plain,html,unread,starred,filenames));
                    }
                    max=Math.Max(max,m.UniqueId.Id);

                }
            }
            uint generation=inbox.UidValidity;
            await client.DisconnectAsync(true,ct);
            Highest=pageEnd??max;
            Generation=generation;
            Items=messages.Take(25).ToList();
            Tracked=pageEnd.HasValue?messages.Where(x=>AlertLog.Id(x)<=pageEnd.Value).ToList():messages;
            Synced=true;
            Ready=true;
            Status="Synced at "+DateTime.Now.ToShortTimeString();
            return;
        }
        catch(MailKit.Security.AuthenticationException){Status="Sign-in failed. Check the address and Google app password.";}
        catch(OperationCanceledException){Status="Sync timed out. Try refreshing.";}
        catch(Exception){Status="Gmail unavailable. Check the connection and IMAP access.";}
    }
}

internal sealed class ConnectForm : Form
{
    private readonly TextBox address=new(){Dock=DockStyle.Fill,PlaceholderText="name@gmail.com",MaxLength=254};
    private readonly TextBox password=new(){Dock=DockStyle.Fill,UseSystemPasswordChar=true,MaxLength=32};
    public Login Value => new(address.Text.Trim().ToLowerInvariant(),password.Text.Replace(" ","").Trim());
    public ConnectForm()
    {
        Text="Connect Gmail to Blink Desktop";FormBorderStyle=FormBorderStyle.FixedDialog;
        Font=new Font("Segoe UI",10);StartPosition=FormStartPosition.CenterParent;
        AutoScaleMode=AutoScaleMode.Dpi;ClientSize=new Size(440,365);MaximizeBox=MinimizeBox=false;
        var grid=new TableLayoutPanel{Dock=DockStyle.Fill,ColumnCount=1,Padding=new Padding(20),AutoSize=true};
        grid.ColumnStyles.Add(new ColumnStyle(SizeType.Percent,100));
        void Caption(string text)=>grid.Controls.Add(new Label{Text=text,AutoSize=true,MaximumSize=new Size(390,0),Margin=new Padding(3,6,3,4)});
        Caption("Gmail address");grid.Controls.Add(address);
        Caption("16-character Google app password");grid.Controls.Add(password);
        Caption("Use a dedicated app password, never your normal Google password. Blink saves it on this PC using your Windows profile and connects directly to Gmail.");
        var help=new LinkLabel{Text="Google app password instructions",AutoSize=true,Margin=new Padding(3,8,3,10)};
        help.LinkClicked+=(_,_)=>Program.Launch("https://support.google.com/mail/answer/185833");
        grid.Controls.Add(help);
        var connect=new Button{Text="Connect",AutoSize=true};
        var cancel=new Button{Text="Cancel",DialogResult=DialogResult.Cancel,AutoSize=true};
        connect.Click+=(_,_)=>{
            if(!Inbox.ValidAddress(Value.Address)||Value.Secret.Length!=16||!Value.Secret.All(char.IsAsciiLetterOrDigit)){
                MessageBox.Show(this,"Enter a valid email and a 16-character Google app password.");return;
            }
            DialogResult=DialogResult.OK;
        };
        var buttons=new FlowLayoutPanel{AutoSize=true,Dock=DockStyle.Fill};
        buttons.Controls.AddRange([connect,cancel]);grid.Controls.Add(buttons);
        Controls.Add(grid);AcceptButton=connect;CancelButton=cancel;
    }
}
