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
            return 0;
        }catch(Exception){return 1;}
        finally{Directory.Delete(temp,true);}
    }
}
