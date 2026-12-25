using System;
using System.IO;
using System.Text;
using BlacksoulsCommunity;

internal static class GraphicsChoiceTests
{
    public static void Run(string root, Action<bool, string> check)
    {
        const string flag = "\"force-high-performance-gpu\"";
        check(GraphicsChoice.With("{}") == "{\"browser\":{\"enabled_labs_experiments\":[" + flag + "]}}", "Ask for the fast graphics chip in a new profile");
        check(GraphicsChoice.With("{\"a\":{\"browser\":{}},\"n\":13370000000000001,\"browser\":{\"x\":\"}\\\"\"}}") == "{\"a\":{\"browser\":{}},\"n\":13370000000000001,\"browser\":{\"enabled_labs_experiments\":[" + flag + "],\"x\":\"}\\\"\"}}", "Add the choice and leave every other setting as written");
        check(GraphicsChoice.With("{\"browser\":{\"enabled_labs_experiments\":[\"other@1\"]}}") == "{\"browser\":{\"enabled_labs_experiments\":[" + flag + ",\"other@1\"]}}", "Keep the other choices of a profile");
        string off = "{\"browser\":{\"enabled_labs_experiments\":[\"force-high-performance-gpu@2\"]}}";
        check(GraphicsChoice.With(off) == off, "Never overrule a choice that was made there");
        foreach (string broken in new[] { "", "{", "[]", "{\"browser\":3}", "{\"browser\":null}", "{\"browser\":{\"enabled_labs_experiments\":\"x\"}}" })
            check(GraphicsChoice.With(broken) == null, "Leave settings alone that are not understood: " + broken);

        string profile = Path.Combine(root, "Browser Profil é"), state = Path.Combine(profile, "Local State");
        check(GraphicsChoice.Prefer(profile) && File.ReadAllText(state).Contains(flag), "Prepare a profile that is not there yet");
        File.WriteAllText(state, "{\"kept\":1}");
        check(!GraphicsChoice.Prefer(profile) && File.ReadAllText(state) == "{\"kept\":1}", "Do it only once, so that it can be turned off");
        string busy = Path.Combine(root, "Browser In Use"); Directory.CreateDirectory(busy);
        File.WriteAllText(Path.Combine(busy, "lockfile"), ""); File.WriteAllText(Path.Combine(busy, "Local State"), "{\"name\":\"é\"}", new UTF8Encoding(false));
        check(!GraphicsChoice.Prefer(busy) && Directory.GetFiles(busy).Length == 2, "Wait while a browser runs on the profile");
        File.Delete(Path.Combine(busy, "lockfile"));
        check(GraphicsChoice.Prefer(busy) && File.ReadAllText(Path.Combine(busy, "Local State")).EndsWith(",\"name\":\"é\"}"), "... and do it the next time");
    }
}
