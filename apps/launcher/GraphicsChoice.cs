using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Text;
using System.Web.Script.Serialization;
using System.Windows.Forms;

namespace BlacksoulsCommunity
{
    // On a computer with two graphics chips Chrome and Edge draw with the weak one, whatever a page asks for. Their own
    // setting for it (chrome://flags, "Force High Performance GPU") is turned on once, in the browser profiles that belong
    // to this game alone. Whoever turns it off there again is left alone: a file beside it says it was done.
    internal static class GraphicsChoice
    {
        internal const string Flag = "force-high-performance-gpu", Marker = "blacksouls-graphics-chosen";

        internal static void Apply(Form launcher)
        {
            try
            {
                Type paths = launcher.GetType().Assembly.GetType("BlacksoulsVR.AppPaths", true);
                foreach (string name in new[] { "ProfileDir", "EdgeProfileDir" })
                    Prefer((string)paths.GetProperty(name, BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic).GetValue(null, null));
            }
            catch (Exception) { } // The game runs without it, only slower.
        }

        // True if the profile was changed. Never while a browser runs on it: that would write its own copy over this one.
        internal static bool Prefer(string profile)
        {
            try
            {
                string marker = Path.Combine(profile, Marker), state = Path.Combine(profile, "Local State");
                if (File.Exists(marker) || File.Exists(Path.Combine(profile, "lockfile"))) return false;
                string before = File.Exists(state) ? File.ReadAllText(state, Encoding.UTF8) : "{}", after = With(before);
                if (after == null) return false;
                Directory.CreateDirectory(profile);
                if (after != before)
                {
                    string fresh = state + ".blacksouls";
                    File.WriteAllText(fresh, after, new UTF8Encoding(false));
                    if (File.Exists(state)) File.Replace(fresh, state, null); else File.Move(fresh, state);
                }
                File.WriteAllText(marker, "");
                return after != before;
            }
            catch (IOException) { return false; }
            catch (UnauthorizedAccessException) { return false; }
        }

        // The same text with the flag added and nothing else touched; null if it is not understood.
        internal static string With(string text)
        {
            Dictionary<string, object> old = Read(text);
            if (old == null) return null;
            object value;
            var browser = old.TryGetValue("browser", out value) ? value as Dictionary<string, object> : null;
            if (value != null && browser == null) return null;
            object flags = null;
            if (browser != null) browser.TryGetValue("enabled_labs_experiments", out flags);
            var list = flags as System.Collections.IEnumerable;
            if (flags != null && (flags is string || list == null)) return null;
            if (list != null && list.Cast<object>().Any(o => (o as string ?? "").Split('@')[0] == Flag)) return text;
            int root = text.IndexOf('{'), at; string add = "\"" + Flag + "\"";
            if (browser == null) { if (value != null || old.ContainsKey("browser")) return null; at = root; add = "\"browser\":{\"enabled_labs_experiments\":[" + add + "]}"; }
            else
            {
                at = Inside(text, root, "browser");
                if (list == null) { if (browser.ContainsKey("enabled_labs_experiments")) return null; add = "\"enabled_labs_experiments\":[" + add + "]"; }
                else at = Inside(text, at, "enabled_labs_experiments");
            }
            if (at < 0) return null;
            int next = at + 1;
            while (next < text.Length && char.IsWhiteSpace(text[next])) next++;
            string result = text.Substring(0, at + 1) + add + (text[next] == '}' || text[next] == ']' ? "" : ",") + text.Substring(at + 1);
            return Read(result) == null ? null : result;
        }

        private static Dictionary<string, object> Read(string text)
        {
            try { return new JavaScriptSerializer { MaxJsonLength = int.MaxValue, RecursionLimit = 200 }.DeserializeObject(text) as Dictionary<string, object>; }
            catch (ArgumentException) { return null; }
            catch (InvalidOperationException) { return null; }
        }

        // Where the value of a key begins, of the object that opens at `open`; -1 if it is not there
        private static int Inside(string text, int open, string key)
        {
            int depth = 0;
            for (int i = open; i >= 0 && i < text.Length; i++)
            {
                char c = text[i];
                if (c == '{' || c == '[') depth++;
                else if (c == '}' || c == ']') { if (--depth == 0) return -1; }
                else if (c == '"')
                {
                    int end = i + 1;
                    while (end < text.Length && text[end] != '"') end += text[end] == '\\' ? 2 : 1;
                    int after = end + 1;
                    while (after < text.Length && char.IsWhiteSpace(text[after])) after++;
                    if (depth == 1 && after < text.Length && text[after] == ':' && text.Substring(i + 1, end - i - 1) == key)
                    {
                        after++;
                        while (after < text.Length && char.IsWhiteSpace(text[after])) after++;
                        return after < text.Length && (text[after] == '{' || text[after] == '[') ? after : -1;
                    }
                    i = end;
                }
            }
            return -1;
        }
    }
}
