using System.Text;
using System.Text.Json;
using System.Security.Cryptography;

namespace Blink;
internal static class Checks
{
    public static int Run()
    {
        string temp=Path.Combine(Path.GetTempPath(),"BlinkCheck-"+Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(temp);
        try
        {
            void Check(bool ok){if(!ok)throw new Exception("Check failed");}
            var store=new AccountStore(temp);
            var user=new Login("test@example.com","examplepasswords");
            store.Save([user]);
            Check(store.Read().Single()==user);
            Check(!Encoding.UTF8.GetString(File.ReadAllBytes(Path.Combine(temp,"accounts.dat"))).Contains(user.Secret));
            store.Save([]);Check(store.Read().Count==0);
            Check(Inbox.ValidAddress(user.Address)&&!Inbox.ValidAddress("bad address"));
            var bytes=RandomNumberGenerator.GetBytes(70000);bytes[0]=77;bytes[1]=90;
            string hash=Convert.ToHexString(SHA256.HashData(bytes)).ToLowerInvariant();
            string Make(string tag="v20.0.0",bool draft=false,bool preview=false,string repo="ProjecttLab/Blink")=>
              JsonSerializer.Serialize(new[]{new{tag_name=tag,draft,prerelease=preview,assets=new[]{
                new{name="Blink-Setup.exe",size=bytes.Length,digest="sha256:"+hash,
                  browser_download_url=$"https://github.com/{repo}/releases/download/{tag}/Blink-Setup.exe"}}}});
            var r=Updates.Parse(Make())!;
            Check(r.Version>Updates.Current&&Updates.Parse(Make("reader-v1.0.0"))==null);
            Check(Updates.Parse(Make(draft:true))==null&&Updates.Parse(Make(preview:true))==null);
            Check(Updates.Parse(Make(repo:"other/project"))==null);
            string path=Path.Combine(temp,"test.bin");
            File.WriteAllBytes(path,bytes);Check(Updates.Matches(path,r));
            bytes[8]^=1;File.WriteAllBytes(path,bytes);Check(!Updates.Matches(path,r));
            File.WriteAllBytes(path,bytes[..900]);Check(!Updates.Matches(path,r));
            var five=Notifications.Examples();
            var expected=new[]{Priority.Low,Priority.Medium,Priority.High,Priority.Medium,Priority.Low};
            Check(five.Select(x=>Alert.From(x).Level).SequenceEqual(expected));
            var htmlAlert=Alert.From(five[0] with {Subject="Interview reminder",Body="",Html="<p>Hello,</p><p>Please confirm your interview by tomorrow.</p><p>Details are attached.</p>"});
            Check(htmlAlert.Level==Priority.High&&htmlAlert.Summary.Contains("interview")&&!htmlAlert.Summary.Contains("<p>"));
            var otp=Alert.From(five[0] with {Subject="Login code 018355",Body="Your OTP is 018355."});
            Check(otp.Level==Priority.High&&!otp.Summary.Contains("018355")&&!otp.Title.Contains("018355"));
            var normal=Alert.From(five[0] with {Subject="Hello",Body="See you this weekend.\nOn Monday Pat wrote:\n> Urgent!"});
            Check(normal.Level==Priority.Medium&&!normal.Summary.Contains("Urgent"));
            var log=new AlertLog();
            var acct=five[0].Account;
            Check(log.Merge(acct,1,0,[]).Count==0);
            log.Save(temp);
            var restored=AlertLog.Load(temp);
            var fresh=restored.Merge(acct,1,5,five);
            Check(fresh.SetEquals(five.Select(m=>m.Key)));
            Check(restored.Merge(acct,1,5,five).Count==0);
            restored.Save(temp);
            Check(!Encoding.UTF8.GetString(File.ReadAllBytes(Path.Combine(temp,"alerts.dat"))).Contains(acct));
            var afterRestart=AlertLog.Load(temp);
            Check(afterRestart.Merge(acct,1,5,five).Count==0&&five.All(afterRestart.Waiting));
            var queue=new AlertList();
            queue.Reconcile(five.Where(afterRestart.Waiting));
            Check(queue.Count==5&&queue.Current?.Mail==five[0]);
            queue.Jump(2);queue.Jump(3);Check(queue.Current?.Mail==five[3]&&queue.Count==5);
            var skipped=queue.Take()!;afterRestart.Dismiss(skipped.Mail);
            Check(queue.Current?.Mail==five[4]&&queue.Count==4&&skipped.Mail.Unread);
            afterRestart.Save(temp);
            var again=AlertLog.Load(temp);
            Check(!again.Waiting(skipped.Mail)&&again.Merge(acct,1,5,five).Count==0);
            Check(again.Merge(acct,2,5,[]).Count==0&&again.For(acct)!.Pending.Length==0);
            var levels=new Cadence();
            foreach(var a in five.Select(Alert.From))levels.Enqueue(a.Mail.Key,a.Level);
            foreach(var a in five.Select(Alert.From))
                for(int i=1;i<=(int)a.Level;i++){
                    var beat=levels.Next(_=>true)!.Value;
                    Check(beat.Key==a.Mail.Key&&beat.End==(i==(int)a.Level));
                }
            Check(levels.Next(_=>true)==null);
            var log2=AlertLog.Load(temp);
            int calls=0;
            using(var testOverlay=new Notifications(log2,(_,_)=>{},()=>{},()=>calls++)){
                testOverlay.Reconcile(five,fresh);
                for(int i=1;i<=12;i++)testOverlay.Tick(Environment.TickCount64+i*2500);
                Check(calls==7); // Skip already removed the fourth entry from the protected queue.
                testOverlay.Reconcile(five,[]);
                Check(calls==7);
            }

            return 0;
        }catch(Exception e){Console.Error.WriteLine(e);return 1;}
        finally{Directory.Delete(temp,true);}
    }
}
