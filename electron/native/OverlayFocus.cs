using System;
using System.Runtime.InteropServices;

class OverlayFocus {
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint pid);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr window, int command);
    [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr window, uint flags);

    static int Main(string[] args) {
        IntPtr foreground = GetForegroundWindow();
        if (args.Length == 0) {
            if (foreground == IntPtr.Zero || !IsWindowVisible(foreground) || IsIconic(foreground) ||
                MonitorFromWindow(foreground, 0) == IntPtr.Zero) return 1;
            uint pid;
            GetWindowThreadProcessId(foreground, out pid);
            Console.WriteLine(foreground.ToInt64() + " " + pid);
            return 0;
        }
        long owner, target;
        uint expectedPid, actualPid;
        if (args.Length != 3 || !long.TryParse(args[0],out owner) || !long.TryParse(args[1],out target) ||
            !uint.TryParse(args[2],out expectedPid) || owner != foreground.ToInt64()) return 1;
        var previous = new IntPtr(target);
        if (!IsWindowVisible(previous) || previous == foreground ||
            GetWindowThreadProcessId(previous,out actualPid) == 0 || actualPid != expectedPid) return 1;
        if (IsIconic(previous)) ShowWindowAsync(previous, 9);
        return SetForegroundWindow(previous) ? 0 : 1;
    }
}
