# Run a save-isolated Windows capture probe on a non-interactive desktop.
# Only use this with temporary copies. Never start the player's launcher here.
param([Parameter(Mandatory)][string]$ProbeDirectory)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath $ProbeDirectory).Path
if ((Split-Path -Parent $root) -ne [IO.Path]::GetTempPath().TrimEnd('\') -or
    (Split-Path -Leaf $root) -notmatch '^souls-eb-test-[0-9a-f-]{36}$') {
    throw 'Expected a temporary Electrobun test directory.'
}
$probe = (Resolve-Path -LiteralPath "$root\probe.exe").Path
if (-not ('PrivateProbe' -as [type])) {
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.ComponentModel;
public static class PrivateProbe {
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
 struct Startup {
   public int cb;public string reserved,desktop,title;
   public int x,y,w,h,cols,rows,fill,flags;
   public short show,reserved2;
   public IntPtr extra,input,output,error;
 }
 [StructLayout(LayoutKind.Sequential)]
 struct Child { public IntPtr process,thread; public int pid,tid; }
 [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
 static extern IntPtr CreateDesktop(string name,IntPtr device,IntPtr mode,int flags,int access,IntPtr sa);
 [DllImport("user32.dll")] static extern bool CloseDesktop(IntPtr d);
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
 static extern bool CreateProcess(string exe,string args,IntPtr psa,IntPtr tsa,bool inherit,uint flags,IntPtr env,string dir,ref Startup si,out Child info);
 [DllImport("kernel32.dll")] static extern uint WaitForSingleObject(IntPtr obj,uint ms);
 [DllImport("kernel32.dll")] static extern bool GetExitCodeProcess(IntPtr obj,out int exit);
 [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
 public static int Run(string file) {
   var name="scenery-"+Guid.NewGuid().ToString("N");
   // Only the probe uses this desktop. Never switch the input desktop.
   var handle=CreateDesktop(name,IntPtr.Zero,IntPtr.Zero,0,0x01ff,IntPtr.Zero);
   if(handle==IntPtr.Zero)throw new Win32Exception();
   try{
     var si=new Startup{cb=Marshal.SizeOf(typeof(Startup)),desktop=name,flags=1,show=0};
     Child child;
     // CREATE_NO_WINDOW | BELOW_NORMAL_PRIORITY_CLASS
     if(!CreateProcess(file,null,IntPtr.Zero,IntPtr.Zero,false,0x08004000,IntPtr.Zero,System.IO.Path.GetDirectoryName(file),ref si,out child))throw new Win32Exception();
     try{
       int status;
       if(WaitForSingleObject(child.process,130000)!=0 || !GetExitCodeProcess(child.process,out status))throw new Exception("Private probe did not exit");
       return status;
     }finally{CloseHandle(child.process);CloseHandle(child.thread);}
   }finally{CloseDesktop(handle);}
 }
}
'@
}
$previousArgs = $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS
$previousProfile = $env:WEBVIEW2_USER_DATA_FOLDER
try {
    # Keep animation frames ticking while occluded. These are functional
    # checks, not foreground FPS measurements.
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--mute-audio --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-background-timer-throttling'
    $env:WEBVIEW2_USER_DATA_FOLDER = "$root\test-profile"
    if ([PrivateProbe]::Run($probe) -ne 0) { throw 'Quiet probe failed' }
} finally {
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = $previousArgs
    $env:WEBVIEW2_USER_DATA_FOLDER = $previousProfile
}
