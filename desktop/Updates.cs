using System.Net.Http;
using System.Security.Cryptography;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace Blink;

internal sealed record Release(Version Version, Uri Url, long Size, string Digest);

internal static class Updates
{
    internal static readonly Version Current = Version.Parse(typeof(Program).Assembly.GetName().Version!.ToString(3));
    const string Repo = "ProjecttLab/Blink";
    static readonly HttpClient http = new(new HttpClientHandler { AllowAutoRedirect = false })
        { Timeout = TimeSpan.FromMinutes(4) };
    static Updates(){http.DefaultRequestHeaders.UserAgent.ParseAdd("BlinkDesktop/"+Current);}
    internal static Release? Parse(string json)
    {
        using var doc=JsonDocument.Parse(json);
        Release? best=null;
        foreach(var r in doc.RootElement.EnumerateArray())
        {
            if(r.GetProperty("draft").GetBoolean()||r.GetProperty("prerelease").GetBoolean())continue;
            var tag=r.GetProperty("tag_name").GetString()??"";
            if(!Regex.IsMatch(tag,@"^v[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}\z")||
               !Version.TryParse(tag[1..],out var version)||version.ToString(3)!=tag[1..])continue;
            if(best!=null&&best.Version>=version)continue;
            string expected=$"https://github.com/{Repo}/releases/download/{tag}/Blink-Setup.exe";
            foreach(var asset in r.GetProperty("assets").EnumerateArray()){
                if(asset.GetProperty("name").GetString()!="Blink-Setup.exe"||
                   asset.GetProperty("browser_download_url").GetString()!=expected||
                   !asset.TryGetProperty("digest",out var d))continue;
                var digest=d.GetString()??"";
                long size=asset.GetProperty("size").GetInt64();
                if(!Regex.IsMatch(digest,@"^sha256:[0-9a-f]{64}\z")||size<65536||size>300_000_000)continue;
                best=new(version,new Uri(expected),size,digest[7..]);
            }
        }
        return best;
    }
    internal static async Task<Release?> Check(CancellationToken token)
    {
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(token);
        timeout.CancelAfter(TimeSpan.FromSeconds(25));
        return Parse(await http.GetStringAsync($"https://api.github.com/repos/{Repo}/releases?per_page=50",timeout.Token));
    }
    static async Task<HttpResponseMessage> Open(Release release,CancellationToken token)
    {
        var response=await http.GetAsync(release.Url,HttpCompletionOption.ResponseHeadersRead,token);
        if((int)response.StatusCode is 301 or 302 or 303 or 307 or 308){
            var to=response.Headers.Location;
            response.Dispose();
            if(to==null||!to.IsAbsoluteUri||to.Scheme!="https"||!to.IsDefaultPort||to.UserInfo!=""||
               to.Host is not ("release-assets.githubusercontent.com" or "objects.githubusercontent.com" or "github-releases.githubusercontent.com"))
                throw new InvalidDataException("Unexpected release host");
            response=await http.GetAsync(to,HttpCompletionOption.ResponseHeadersRead,token);
        }
        if(!response.IsSuccessStatusCode){response.Dispose();throw new IOException("Installer unavailable");}
        return response;
    }
    internal static bool Matches(string path,Release release)
    {
        using var input=File.OpenRead(path);
        return input.Length==release.Size && input.ReadByte()==77 && input.ReadByte()==90 && Hash(input)==release.Digest;
    }
    static string Hash(Stream data){data.Position=0;return Convert.ToHexString(SHA256.HashData(data)).ToLowerInvariant();}
    internal static async Task<string> Download(Release r,string directory,IProgress<int> progress,CancellationToken stop)
    {
        if(r.Version<Current)throw new InvalidOperationException("Older version");
        Directory.CreateDirectory(directory);
        string dest=Path.Combine(directory,"Blink-Setup-"+r.Version+".exe");
        string tmp=dest+"."+Guid.NewGuid().ToString("N")+".part";
        using var timeout=CancellationTokenSource.CreateLinkedTokenSource(stop);
        timeout.CancelAfter(TimeSpan.FromMinutes(5));
        var ct=timeout.Token;
        try{
            using var response=await Open(r,ct);
            using var stream=await response.Content.ReadAsStreamAsync(ct);
            long received=0;int last=-1;
            byte[] buf=new byte[81920];
            await using(var file=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write,FileShare.None,81920,true))
            {
                int read;
                while((read=await stream.ReadAsync(buf,ct))>0){
                    received+=read;
                    if(received>r.Size)throw new InvalidDataException("Incorrect length");
                    await file.WriteAsync(buf.AsMemory(0,read),ct);
                    int percent=(int)(100*received/r.Size);
                    if(last!=percent){progress.Report(percent);last=percent;}
                }
            }
            if(received!=r.Size||!await Task.Run(()=>Matches(tmp,r),ct))throw new InvalidDataException("Integrity check failed");
            File.Move(tmp,dest,true);return dest;
        }finally{File.Delete(tmp);}
    }
}
