// Baby Bash launcher: opens the game full screen in Edge and keeps small hands inside it.
// Only letters, numbers, space and Escape reach Windows. Every other key is swallowed and
// turned into a harmless F20, which the game shows as a friendly shape. The mouse cannot leave the
// game's screen, so something else can safely play on a second one.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("Baby Bash")]

static class BabyBash
{
    const int WH_KEYBOARD_LL = 13, WH_MOUSE_LL = 14, WM_MOUSEMOVE = 0x200, WM_KEYDOWN = 0x100, WM_SYSKEYDOWN = 0x104;
    const int VK_ESCAPE = 0x1B, VK_SPACE = 0x20, VK_F20 = 0x83;
    static readonly IntPtr OURS = new IntPtr(0x42534D);      // marks the F20 presses we send ourselves
    static readonly IntPtr TOPMOST = new IntPtr(-1);

    static HookProc keyProc = OnKey, mouseProc = OnMouse;    // kept alive for the whole run
    static volatile bool locked, finished;
    static Rectangle area;                                   // the game's screen
    static readonly List<Form> covers = new List<Form>();
    static readonly HashSet<int> down = new HashSet<int>();
    static Process edge;
    static IntPtr game = IntPtr.Zero;
    static DateTime started = DateTime.Now, escSince = DateTime.MaxValue;
    static string folder, settingsFile, saved = "";
    static ApplicationContext app;

    [STAThread]
    static void Main()
    {
        bool first;
        using (new Mutex(true, "BabyBashGame", out first))
        {
            if (!first) return;
            SetProcessDPIAware();
            folder = AppDomain.CurrentDomain.BaseDirectory;
            settingsFile = Path.Combine(folder, "data", "settings.txt");
            string page = Path.Combine(folder, "game", "index.html"), exe = FindEdge();
            if (exe == null || !File.Exists(page))
            {
                MessageBox.Show(exe == null ? "Baby Bash needs Microsoft Edge, and it was not found." : "The \"game\" folder must sit next to Baby Bash.exe.", "Baby Bash");
                return;
            }
            Directory.CreateDirectory(Path.Combine(folder, "data"));
            if (File.Exists(settingsFile)) saved = File.ReadAllText(settingsFile).Trim();
            if (!Regex.IsMatch(saved, "^[a-z0-9=&]*$")) saved = "";
            area = Screen.PrimaryScreen.Bounds;

            var keys = new StickyKeys();
            try
            {
                if (!Lock()) { MessageBox.Show("The keyboard could not be locked, so the game did not start.", "Baby Bash"); return; }
                keys.Off();
                MakeCovers();
                ShowCovers();
                var start = new ProcessStartInfo(exe,
                    "--kiosk \"" + new Uri(page).AbsoluteUri + "#" + saved + "\" --edge-kiosk-type=fullscreen --kiosk-idle-timeout-minutes=0" +
                    " --user-data-dir=\"" + Path.Combine(folder, "data", "edge") + "\" --no-first-run --no-default-browser-check --disable-background-mode" +
                    " --disable-pinch --overscroll-history-navigation=0 --autoplay-policy=no-user-gesture-required" +
                    " --window-position=" + area.X + "," + area.Y) { UseShellExecute = false };
                start.EnvironmentVariables.Remove("__COMPAT_LAYER");   // Windows adds this on a double-click, and it makes Edge restart itself
                edge = Process.Start(start);
                app = new ApplicationContext();
                var watch = new System.Windows.Forms.Timer { Interval = 200 };
                watch.Tick += delegate { Watch(); };
                watch.Start();
                Application.Run(app);
            }
            finally
            {
                finished = true;                             // from here on every key and click passes through again
                keys.Restore();
                ClipCursor(IntPtr.Zero);
                try { if (edge != null && !edge.HasExited) { if (game != IntPtr.Zero) PostMessage(game, 0x10, IntPtr.Zero, IntPtr.Zero); if (!edge.WaitForExit(2500)) edge.Kill(); } } catch { }
            }
        }
    }

    static string FindEdge()
    {
        foreach (var v in new[] { "ProgramFiles(x86)", "ProgramFiles", "LocalAppData" })
        {
            string root = Environment.GetEnvironmentVariable(v);
            if (root == null) continue;
            string p = Path.Combine(root, @"Microsoft\Edge\Application\msedge.exe");
            if (File.Exists(p)) return p;
        }
        return null;
    }

    // ---- keyboard and mouse ----
    // The hooks get a thread of their own, so nothing else the launcher does can slow the mouse down.
    // Windows removes them when the program ends.
    static bool Lock()
    {
        var ready = new ManualResetEvent(false);
        var t = new Thread(delegate()
        {
            IntPtr module = GetModuleHandle(null);
            locked = SetWindowsHookEx(WH_KEYBOARD_LL, keyProc, module, 0) != IntPtr.Zero && SetWindowsHookEx(WH_MOUSE_LL, mouseProc, module, 0) != IntPtr.Zero;
            ready.Set();
            if (locked) Application.Run();
        });
        t.IsBackground = true;
        t.Start();
        ready.WaitOne();
        if (!locked) finished = true;
        return locked;
    }

    // Moves that would leave the game's screen are dropped, and so is any click or scroll outside it
    static IntPtr OnMouse(int code, IntPtr msg, IntPtr data)
    {
        if (code < 0 || finished) return CallNextHookEx(IntPtr.Zero, code, msg, data);
        int x = Marshal.ReadInt32(data), y = Marshal.ReadInt32(data, 4);
        if (area.Contains(x, y)) return CallNextHookEx(IntPtr.Zero, code, msg, data);
        if ((int)msg == WM_MOUSEMOVE) SetCursorPos(Math.Max(area.Left, Math.Min(area.Right - 1, x)), Math.Max(area.Top, Math.Min(area.Bottom - 1, y)));
        return new IntPtr(1);
    }

    static bool Allowed(int vk) { return (vk >= 'A' && vk <= 'Z') || (vk >= '0' && vk <= '9') || (vk >= 0x60 && vk <= 0x69) || vk == VK_SPACE || vk == VK_ESCAPE; }

    static IntPtr OnKey(int code, IntPtr msg, IntPtr data)
    {
        if (code < 0 || finished) return CallNextHookEx(IntPtr.Zero, code, msg, data);
        var k = (KeyInfo)Marshal.PtrToStructure(data, typeof(KeyInfo));
        if (k.extra == OURS) return CallNextHookEx(IntPtr.Zero, code, msg, data);
        int vk = (int)k.vk;
        bool press = (int)msg == WM_KEYDOWN || (int)msg == WM_SYSKEYDOWN;
        bool fresh = press && down.Add(vk);
        if (!press) down.Remove(vk);
        if (vk == VK_ESCAPE) { if (fresh) escSince = DateTime.Now; if (!press) escSince = DateTime.MaxValue; }
        if (Allowed(vk))
            // A held key must not repeat, and nothing may be typed into another window (space would pause
            // a video, say). Key-ups always go through so nothing gets stuck.
            return press && (!fresh || game == IntPtr.Zero || GetForegroundWindow() != game) ? new IntPtr(1) : CallNextHookEx(IntPtr.Zero, code, msg, data);
        if (fresh && game != IntPtr.Zero && GetForegroundWindow() == game) ThreadPool.QueueUserWorkItem(delegate { keybd_event(VK_F20, 0, 0, OURS); keybd_event(VK_F20, 0, 2, OURS); });
        return new IntPtr(1);
    }

    // ---- keep the game in front, save settings, notice Quit ----
    static void Watch()
    {
        if (edge.HasExited && !FollowGame()) { app.ExitThread(); return; }
        // Spare way out if the page ever stops responding: hold Escape for ten seconds. A healthy page has
        // opened its menu long before that, which cancels this, so leaning on the key cannot quit the game.
        if (escSince != DateTime.MaxValue && (DateTime.Now - escSince).TotalSeconds > 10) { app.ExitThread(); return; }

        if (game == IntPtr.Zero || !IsWindow(game)) game = FindGame();
        if (game == IntPtr.Zero) { if ((DateTime.Now - started).TotalSeconds > 30) app.ExitThread(); return; }

        var t = new StringBuilder(400);
        GetWindowText(game, t, t.Capacity);
        Match m = Regex.Match(t.ToString(), @"^Baby Bash \[([a-z0-9=&]+)\]( menu)?");
        if (m.Success)
        {
            string v = m.Groups[1].Value;
            if (m.Groups[2].Success) escSince = DateTime.MaxValue;
            if (v == "quit") { app.ExitThread(); return; }
            if (v != saved) { saved = v; ShowCovers(); try { File.WriteAllText(settingsFile, v); } catch { } }
        }

        if (GetForegroundWindow() != game)
        {
            uint pid, me = GetCurrentThreadId(), them = GetWindowThreadProcessId(GetForegroundWindow(), out pid);
            if (them != 0 && them != me) AttachThreadInput(me, them, true);
            ShowWindow(game, IsIconic(game) ? 9 : 5);
            SetForegroundWindow(game);
            if (them != 0 && them != me) AttachThreadInput(me, them, false);
        }
        SetWindowPos(game, TOPMOST, 0, 0, 0, 0, 0x13);       // stay on top, without moving, resizing or activating
        area = Screen.PrimaryScreen.Bounds;
        var r = new Rect { l = area.Left, t = area.Top, r = area.Right, b = area.Bottom };
        ClipCursor(ref r);
    }

    // Edge can hand the game over to another Edge process and close the one we started. The lock must
    // stay on then, so look for the game's new window. True while the game is open or may still open.
    static bool FollowGame()
    {
        IntPtr w = FindGame();
        if (w == IntPtr.Zero) return game == IntPtr.Zero && (DateTime.Now - started).TotalSeconds < 15;
        uint pid; GetWindowThreadProcessId(w, out pid);
        try { edge = Process.GetProcessById((int)pid); game = w; return true; } catch (ArgumentException) { return false; }
    }

    static bool IsEdge(uint pid)
    {
        try { using (var p = Process.GetProcessById((int)pid)) return p.ProcessName.ToLowerInvariant() == "msedge"; } catch { return false; }
    }

    static IntPtr FindGame()
    {
        IntPtr found = IntPtr.Zero;
        bool any = edge.HasExited;
        EnumWindows(delegate(IntPtr h, IntPtr p)
        {
            uint pid; GetWindowThreadProcessId(h, out pid);
            if ((pid != edge.Id && !any) || !IsWindowVisible(h)) return true;
            var t = new StringBuilder(200); GetWindowText(h, t, 200);
            if (!t.ToString().StartsWith("Baby Bash [") || (any && !IsEdge(pid))) return true;
            found = h; return false;
        }, IntPtr.Zero);
        return found;
    }

    static void ShowCovers()
    {
        bool on = saved.Contains("others=cover");
        foreach (Form c in covers) if (c.Visible != on) c.Visible = on;
    }

    static void MakeCovers()
    {
        foreach (Screen s in Screen.AllScreens)
        {
            if (s.Primary) continue;
            covers.Add(new Cover { FormBorderStyle = FormBorderStyle.None, StartPosition = FormStartPosition.Manual, Bounds = s.Bounds, BackColor = Color.FromArgb(32, 40, 58), ShowInTaskbar = false, TopMost = true });
        }
    }
    class Cover : Form { protected override bool ShowWithoutActivation { get { return true; } } }

    // Five quick Shift presses normally pop up the Sticky Keys window. Those shortcuts are paused
    // while the game runs and put back afterwards; nothing is saved to the Windows profile.
    class StickyKeys
    {
        KeyFlags sticky = new KeyFlags { size = 8 }, toggle = new KeyFlags { size = 8 };
        FilterKeys filter = new FilterKeys { size = 24 };
        bool s, t, f;
        public void Off()
        {
            s = SystemParametersInfo(0x3A, 8, ref sticky, 0); t = SystemParametersInfo(0x34, 8, ref toggle, 0); f = SystemParametersInfo(0x32, 24, ref filter, 0);
            // only touch the shortcut (4) and its confirmation (8), and leave alone anything the person has switched on
            if (s && (sticky.flags & 1) == 0) { var x = sticky; x.flags &= ~12u; SystemParametersInfo(0x3B, 8, ref x, 0); }
            if (t && (toggle.flags & 1) == 0) { var x = toggle; x.flags &= ~12u; SystemParametersInfo(0x35, 8, ref x, 0); }
            if (f && (filter.flags & 1) == 0) { var x = filter; x.flags &= ~12u; SystemParametersInfo(0x33, 24, ref x, 0); }
        }
        public void Restore()
        {
            if (s) SystemParametersInfo(0x3B, 8, ref sticky, 0);
            if (t) SystemParametersInfo(0x35, 8, ref toggle, 0);
            if (f) SystemParametersInfo(0x33, 24, ref filter, 0);
        }
    }

    // ---- Windows calls ----
    delegate IntPtr HookProc(int code, IntPtr w, IntPtr l);
    delegate bool EnumProc(IntPtr h, IntPtr p);
    [StructLayout(LayoutKind.Sequential)] struct KeyInfo { public uint vk, scan, flags, time; public IntPtr extra; }
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int l, t, r, b; }
    [StructLayout(LayoutKind.Sequential)] struct KeyFlags { public uint size, flags; }
    [StructLayout(LayoutKind.Sequential)] struct FilterKeys { public uint size, flags, wait, delay, repeat, bounce; }
    [DllImport("user32.dll", SetLastError = true)] static extern IntPtr SetWindowsHookEx(int id, HookProc p, IntPtr mod, uint thread);
    [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
    [DllImport("user32.dll")] static extern IntPtr CallNextHookEx(IntPtr h, int code, IntPtr w, IntPtr l);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetModuleHandle(string n);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
    [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, IntPtr extra);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int max);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool on);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int w, int ht, uint flags);
    [DllImport("user32.dll")] static extern bool ClipCursor(ref Rect r);
    [DllImport("user32.dll")] static extern bool ClipCursor(IntPtr none);
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint n, ref KeyFlags k, uint save);
    [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint a, uint n, ref FilterKeys k, uint save);
}
