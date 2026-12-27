// Console entry point for the existing Win32 game service under Wine.
// No WinForms launcher, browser selection or duplicate gameplay logic.
using System;
using System.IO;
using System.Threading;

namespace BlacksoulsVR
{
    internal static class DesktopServer
    {
        public static int Main(string[] args)
        {
            int port;
            if (args.Length != 5 || !Int32.TryParse(args[0], out port) || port < 1024 || port > 65535) return 2;
            string problem;
            var game = GameFiles.Open(args[1], out problem);
            if (game == null) { Console.Error.WriteLine(problem); return 1; }
            var app = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app");
            if (!File.Exists(Path.Combine(app,"index.html"))) return 2;
            Directory.CreateDirectory(args[2]);
            var service = new GameServer(game, args[3], args[2], app, port);
            service.MapRules = Environment.GetEnvironmentVariable("SOULS_MAP_RULES") != "0";
            try {
                service.Start();
                File.WriteAllText(args[4],service.Url);
                while (File.Exists(args[4])) Thread.Sleep(200);
            } finally { service.Stop(); }
            return 0;
        }
    }
}
