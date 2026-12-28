// Exercise the production feed and download logic as a prior version. Never run the file.
namespace Blink;
internal static class Program
{
    static async Task Main()
    {
        string temp=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N"));
        try
        {
            var token=CancellationToken.None;
            var release=await Updates.Check(token)??throw new InvalidDataException("Desktop release missing");
            Console.WriteLine($"Detected {release.Version} from {release.Url}");
            if(release.Version<=Updates.Current)throw new InvalidDataException("No upgrade");
            string file=await Updates.Download(release,temp,new Progress<int>(),token);
            if(!Updates.Matches(file,release))throw new InvalidDataException("Downloaded file verification failed");
            Console.WriteLine($"Verified {release.Size} bytes. SHA-256 {release.Digest}");
        }
        finally{if(Directory.Exists(temp))Directory.Delete(temp,true);}
    }
}
