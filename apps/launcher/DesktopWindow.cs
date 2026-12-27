using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

namespace BlacksoulsCommunity
{
    // Optional companion to the Windows launcher. Keep the pinned engine in
    // charge of the game directory, saves, HTTP server and WebXR launch.
    internal static class DesktopWindow
    {
        private const BindingFlags Private = BindingFlags.Instance | BindingFlags.NonPublic;
        private static readonly string Root = Path.Combine(Program.AppDirectory, "SoulsDesktop");
        private static readonly string Bin = Path.Combine(Root, "bin");
        private static readonly string Exe = Path.Combine(Bin, "launcher.exe");

        internal static bool Installed
        {
            get
            {
                return Environment.Is64BitOperatingSystem && File.Exists(Exe)
                    && File.Exists(Path.Combine(Bin, "bun.exe"))
                    && File.Exists(Path.Combine(Bin, "ElectrobunCore.dll"))
                    && File.Exists(Path.Combine(Root, "Resources", "app", "bun", "index.js"));
            }
        }

        internal static bool UseDesktop(int browser, bool vr, bool steamLaunch)
        {
            return browser == 0 && !vr && !steamLaunch;
        }

        private static object Call(Form form, string method, params object[] args)
        {
            return form.GetType().GetMethod(method, Private).Invoke(form, args);
        }

        internal static ProcessStartInfo StartInfo(int port, string language, bool editor)
        {
            var start = new ProcessStartInfo(Exe) {
                WorkingDirectory = Bin, UseShellExecute = false, CreateNoWindow = true
            };
            start.EnvironmentVariables["SOULS_PORT"] = port.ToString(CultureInfo.InvariantCulture);
            start.EnvironmentVariables["SOULS_LANG"] = language;
            start.EnvironmentVariables["SOULS_PAGE"] = editor ? "editor" : "game";
            return start;
        }

        internal static Button Route(Form form, Button original, bool editor)
        {
            if (!Installed) return original;
            var button = new Button { Text = original.Text };
            if (editor) original.TextChanged += delegate { button.Text = original.Text; };
            button.Click += delegate {
                try
                {
                    var browser = (ComboBox)EngineHost.Field(form, "browserBox");
                    var options = EngineHost.Field(form, "opt");
                    bool steam = (bool)options.GetType().GetField("Launch").GetValue(options);
                    bool vr = ((CheckBox)EngineHost.Field(form, "autoVrBox")).Checked;
                    if (!UseDesktop(browser.SelectedIndex, vr, steam))
                    {
                        Call(form, editor ? "OpenEditor" : "LaunchAsync");
                        return;
                    }
                    object game = Call(form, "CheckGame");
                    if (game == null)
                    {
                        MessageBox.Show(form, ((Label)EngineHost.Field(form, "gameState")).Text, form.Text);
                        return;
                    }
                    Call(form, "SaveConfig");
                    string url = (string)Call(form, "EnsureServer", game);
                    if (url == null) return;
                    string html = Path.Combine(Program.AppDirectory, "app", editor ? "mapedit.html" : "index.html");
                    if (!File.Exists(html)) throw new FileNotFoundException(html);
                    string language = (string)form.GetType().Assembly.GetType("BlacksoulsVR.Lang").GetField("Current").GetValue(null);
                    Process.Start(StartInfo(new Uri(url).Port, language, editor)).Dispose();
                    Call(form, "Log", "BLACK SOULS II VR  ·  Electrobun  ·  " + button.Text);
                }
                catch (Exception e)
                {
                    MessageBox.Show(form, e.GetBaseException().Message, form.Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
                }
            };
            return button;
        }
    }
}
