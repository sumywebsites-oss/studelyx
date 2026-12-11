using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.Windows.Automation;

// Restricted accessibility adapter for Microsoft Teams. No coordinates,
// keystrokes, shell execution, authentication or general-purpose actions.
class TeamsAutomation {
 static JavaScriptSerializer Json = new JavaScriptSerializer();
 static string Text(Dictionary<string,object> r,string key) { return r.ContainsKey(key) ? Convert.ToString(r[key]) : ""; }
 static bool Flag(Dictionary<string,object> r,string key) { return r.ContainsKey(key)&&r[key] is bool&&(bool)r[key]; }
 static string Norm(string text) { return Regex.Replace((text??"").ToLowerInvariant(),@"\s+"," ").Trim(); }
 static bool TeamWindow(AutomationElement w) {
  try { string n=Process.GetProcessById(w.Current.ProcessId).ProcessName;return n.Equals("ms-teams",StringComparison.OrdinalIgnoreCase)||n.Equals("Teams",StringComparison.OrdinalIgnoreCase); } catch {return false;}
 }
 static bool Visible(AutomationElement el) { try{return !el.Current.IsOffscreen&&el.Current.IsEnabled;}catch{return false;} }
 static List<AutomationElement> Elements(AutomationElement w) {
  return w.FindAll(TreeScope.Descendants,Condition.TrueCondition).Cast<AutomationElement>().Take(2500).Where(Visible).ToList();
 }
 static AutomationElement One(IEnumerable<AutomationElement> elements) {var a=elements.Take(2).ToArray();return a.Length==1?a[0]:null;}
 static AutomationElement Button(List<AutomationElement> elements,string pattern) {return One(elements.Where(e=>e.Current.ControlType==ControlType.Button&&Regex.IsMatch(Norm(e.Current.Name),pattern)));}
 static AutomationElement Join(List<AutomationElement> elements) {
  return One(elements.Where(e=>e.Current.AutomationId=="prejoin-join-button"))??Button(elements,@"^(join now|join meeting|присоединиться|присоединиться сейчас|приєднатися|приєднатися зараз|долучитися|долучитися зараз)$");
 }
 static AutomationElement Leave(List<AutomationElement> elements) {
  return One(elements.Where(e=>e.Current.AutomationId=="call-hangup"||e.Current.AutomationId=="hangup-button"))??Button(elements,@"^(leave|leave call|leave meeting|покинуть собрание|выйти|залишити|залишити нараду|покинути)( \(.*\))?$");
 }
 // Read-only participation diagnostics. Do not infer a toggle from a generic
 // "Reactions" button and never report an unavailable participant list as zero.
 static bool? HandRaised(string name) {
  string n=Norm(name);
  if(Regex.IsMatch(n,@"^(lower (your )?hand|опустить руку|опустити руку)( \(.*\))?$"))return true;
  if(Regex.IsMatch(n,@"^(raise (your )?hand|поднять руку|підняти руку)( \(.*\))?$"))return false;
  return null;
 }
 static bool RaisedLabel(string name){return Regex.IsMatch(Norm(name),@"^(hand raised|raised hand|рука поднята|поднятая рука|руку піднято|піднята рука)([. ]|$)");}
 static Dictionary<string,object> Participation(List<AutomationElement> elements){
  var controls=elements.Where(e=>e.Current.ControlType==ControlType.Button&&HandRaised(e.Current.Name).HasValue).Take(2).ToArray();
  bool? hand=controls.Length==1?HandRaised(controls[0].Current.Name):null;
  var list=One(elements.Where(e=>e.Current.ControlType==ControlType.List&&Regex.IsMatch(Norm(e.Current.Name),@"^(participants|meeting participants|участники|участники собрания|учасники|учасники наради)( \(\d+\))?$")));
  int? count=null;
  if(list!=null){
   var rows=list.FindAll(TreeScope.Children,new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.ListItem)).Cast<AutomationElement>().ToArray();
   // Virtualized/offscreen rows make the total unknowable. Return null rather
   // than a falsely complete count or reading names into a saved transcript.
   if(rows.Length>0&&rows.All(Visible))count=rows.Count(row=>RaisedLabel(row.Current.Name)||Elements(row).Any(e=>RaisedLabel(e.Current.Name)));
  }
  return new Dictionary<string,object>{{"handRaised",hand},{"visibleRaisedHands",count}};
 }
 // Read only the caption pane of the owned call. Ignore chat, names in the
 // participant list and text elsewhere in the window.
 static string LatestCaption(List<AutomationElement> elements) {
  var pane=One(elements.Where(e=>{
   var type=e.Current.ControlType;
   return (type==ControlType.Pane||type==ControlType.Group||type==ControlType.List||type==ControlType.Custom)
    && (Regex.IsMatch(e.Current.AutomationId??"", @"^(closed-caption-container|live-captions-container|closed-captions-panel)$")
     ||Regex.IsMatch(Norm(e.Current.Name),@"^(live captions|captions|субтитры|живые субтитры|динамические субтитры|субтитри|живі субтитри)$"));
  }));
  if(pane==null)return null;
  var rows=Elements(pane).Where(e=>e.Current.ControlType==ControlType.Text&&!String.IsNullOrWhiteSpace(e.Current.Name)).ToList();
  var text=rows.LastOrDefault(e=>Regex.IsMatch(e.Current.AutomationId??"", @"^(closed-caption-text|caption-text|captionText)[-0-9]*$"))??rows.LastOrDefault();
  if(text==null)return "";
  var value=text.Current.Name;return value.Length>800?value.Substring(value.Length-800):value;
 }
 static AutomationElement Device(List<AutomationElement> elements,bool camera) {
  string[] ids=camera?new[]{"toggle-camera","prejoin-camera-toggle","video-button"}:new[]{"toggle-mute","prejoin-microphone-toggle","microphone-button"};
  return One(elements.Where(e=>ids.Contains(e.Current.AutomationId)))??One(elements.Where(e=>{
   if(e.Current.ControlType!=ControlType.CheckBox&&e.Current.ControlType!=ControlType.Button)return false;
   object p;
   // Teams also has microphone-settings and microphone-test buttons. Only a
   // state/action label or a real toggle can be the device switch.
   return DeviceCandidate(e.Current.Name,camera,e.TryGetCurrentPattern(TogglePattern.Pattern,out p));
  }));
 }
 static bool DeviceName(string name,bool camera){return Regex.IsMatch(Norm(name),camera?@"camera|камер":@"microphone|мікрофон|микрофон|\bmute\b|unmute");}
 static bool DeviceCandidate(string name,bool camera,bool hasToggle){return DeviceName(name,camera)&&(NamedState(name).HasValue||hasToggle);}
 static bool? NamedState(string name) {
  string n=Norm(name);
  if(Regex.IsMatch(n,@"^turn .+ on or off"))return null;
  if(Regex.IsMatch(n,@"^(turn .+ off|disable |выключить |отключить |вимкнути |mute(?: |$))"))return true;
  if(Regex.IsMatch(n,@"^(turn .+ on|enable |включить |увімкнути |unmute(?: |$))"))return false;
  if(Regex.IsMatch(n,@"^(camera|microphone|камера|микрофон|мікрофон) (is )?(off|disabled|выключена?|отключена?|вимкнено)$"))return false;
  if(Regex.IsMatch(n,@"^(camera|microphone|камера|микрофон|мікрофон) (is )?(on|enabled|включена?|увімкнено)$"))return true;
  return null;
 }
 static bool? On(AutomationElement e) {
  if(e==null)return null;object p;bool? named=NamedState(e.Current.Name);if(named.HasValue)return named;
  // A mute toggle may expose true=muted; without an explicit action/state name
  // it is unsafe to infer true=microphone enabled.
  if(Regex.IsMatch(Norm(e.Current.Name)+" "+e.Current.AutomationId,@"mute|muted"))return null;
  if(e.TryGetCurrentPattern(TogglePattern.Pattern,out p)){ToggleState s=((TogglePattern)p).Current.ToggleState;return s==ToggleState.Indeterminate?(bool?)null:s==ToggleState.On;}
  return null;
 }
 static bool Toggle(AutomationElement e) {object p;if(e.TryGetCurrentPattern(TogglePattern.Pattern,out p)){((TogglePattern)p).Toggle();return true;}if(e.TryGetCurrentPattern(InvokePattern.Pattern,out p)){((InvokePattern)p).Invoke();return true;}return false;}
 static bool Matches(AutomationElement w,List<AutomationElement> elements,string title) {
  if(title.Trim().Length<2)return false;string n=Norm(title);
  return Norm(w.Current.Name).Split('|').Any(part=>part.Trim()==n)||elements.Any(e=>e.Current.ControlType==ControlType.Text&&Norm(e.Current.Name)==n);
 }
 static string CallToken(AutomationElement window,AutomationElement leave){
  if(leave==null)return null;
  try{return window.Current.ProcessId+":"+String.Join(".",window.GetRuntimeId())+":"+String.Join(".",leave.GetRuntimeId());}catch{return null;}
 }
 // A channel's Join action is not a prejoin screen, and an account's Leave /
 // sign-out action is not proof of a call. Stable call IDs are sufficient;
 // localized fallback labels need the camera AND microphone controls too.
 // Partial call evidence remains unknown and blocks unattended actions.
 static string Scene(bool join,bool strongJoin,bool leave,bool strongLeave,bool camera,bool microphone,bool lobby){
  bool media=camera&&microphone;
  if(strongJoin&&strongLeave)return "unknown-call";
  if(leave&&(strongLeave||media))return lobby?"lobby":"joined";
  if(join&&(strongJoin||media))return "prejoin";
  if(leave||lobby||(join&&(camera||microphone)))return "unknown-call";
  return "other";
 }
 static Dictionary<string,object> State(AutomationElement w,List<AutomationElement> el,string title) {
  var join=Join(el);var camera=Device(el,true);var microphone=Device(el,false);
  bool lobby=el.Any(e=>e.Current.ControlType==ControlType.Text&&Regex.IsMatch(Norm(e.Current.Name),@"someone .* let you in|waiting for .* let you in|we.ve let .* know you.re waiting|ожидайте.*допуст|ожидание.*допуск|кто-то.*впуст|очікуйте.*дозвол|хтось.*впуст|очікування.*допуск"));
  var leave=Leave(el);
  string stage=Scene(join!=null,join!=null&&join.Current.AutomationId=="prejoin-join-button",leave!=null,leave!=null&&(leave.Current.AutomationId=="call-hangup"||leave.Current.AutomationId=="hangup-button"),camera!=null,microphone!=null,lobby);
  return new Dictionary<string,object>{{"handle",w.Current.NativeWindowHandle.ToString()},{"stage",stage},{"matchesTitle",Matches(w,el,title)},{"camera",On(camera)},{"microphone",On(microphone)},{"callToken",stage=="joined"||stage=="lobby"?CallToken(w,leave):null}};
 }
 static object Run(Dictionary<string,object> r) {
  string op=Text(r,"op"),title=Text(r,"meetingTitle");if(title.Length>200)throw new Exception();
  if(op=="scan") {
   var result=new List<object>();foreach(AutomationElement w in AutomationElement.RootElement.FindAll(TreeScope.Children,Condition.TrueCondition))if(TeamWindow(w)){try{var foundElements=Elements(w);var snapshot=State(w,foundElements,title);if(Flag(r,"participation")&&(bool)snapshot["matchesTitle"]&&(string)snapshot["stage"]=="joined")foreach(var pair in Participation(foundElements))snapshot[pair.Key]=pair.Value;if(Text(r,"captionHandle")==Text(snapshot,"handle") && Text(r,"captionToken")!="" && Text(r,"captionToken")==Text(snapshot,"callToken") && (bool)snapshot["matchesTitle"] && (string)snapshot["stage"]=="joined")snapshot["caption"]=LatestCaption(foundElements);result.Add(snapshot);}catch{}}
   return new {windows=result};
  }
  if(op!="step"&&op!="leave"&&op!="raise")throw new Exception();long handle;if(!long.TryParse(Text(r,"handle"),out handle)||handle==0)throw new Exception();
  var window=AutomationElement.FromHandle(new IntPtr(handle));if(!TeamWindow(window))throw new Exception();var elements=Elements(window);var state=State(window,elements,title);
  if(op=="raise"){
   if(!(bool)state["matchesTitle"]||(string)state["stage"]!="joined"||String.IsNullOrEmpty(Text(r,"callToken"))||Text(r,"callToken")!=(string)state["callToken"])return new{stage="attention",reason="call-identity-changed"};
   var button=One(elements.Where(e=>e.Current.ControlType==ControlType.Button&&HandRaised(e.Current.Name).HasValue));
   if(button==null)return new{stage="attention",reason="hand-unavailable"};
   if(HandRaised(button.Current.Name)!=false)return new{stage="already-raised"};
   object invoke;if(!button.TryGetCurrentPattern(InvokePattern.Pattern,out invoke))return new{stage="attention",reason="hand-unavailable"};
   if(HandRaised(button.Current.Name)!=false)return new{stage="already-raised"};
   ((InvokePattern)invoke).Invoke();return new{stage="raise-requested"};
  }
  if(op=="leave"){
   if(!(bool)state["matchesTitle"]||((string)state["stage"]!="joined"&&(string)state["stage"]!="lobby")||String.IsNullOrEmpty(Text(r,"callToken"))||Text(r,"callToken")!=(string)state["callToken"])return new{stage="attention",reason="call-identity-changed"};
   // Invoke the exact Leave button, not its menu or "end for everyone".
   object action;var leave=Leave(elements);if(leave==null||!leave.TryGetCurrentPattern(InvokePattern.Pattern,out action))return new{stage="attention",reason="leave-control-unavailable"};
   ((InvokePattern)action).Invoke();return new{stage="leaving"};
  }
  if((string)state["stage"]!="prejoin")return state;
  if(!(bool)state["matchesTitle"])return new{stage="attention",reason="meeting-title-mismatch"};
  if(!On(Device(elements,true)).HasValue||!On(Device(elements,false)).HasValue)return new{stage="attention",reason="device-state-unknown"};
  foreach(string kind in new[]{"camera","microphone"}) {
   var control=Device(elements,kind=="camera");bool? current=On(control);
   if(!current.HasValue)return new{stage="attention",reason="device-state-unknown"};
   if(current.Value!=Flag(r,kind)){if(Text(r,"action")!="configure"||!Toggle(control))return new{stage="attention",reason="device-state-mismatch"};return new{stage="configuring"};}
  }
  if(Text(r,"action")=="join") {object p;var join=Join(elements);if(join==null||!join.TryGetCurrentPattern(InvokePattern.Pattern,out p))return new{stage="attention",reason="join-control-unavailable"};((InvokePattern)p).Invoke();return new{stage="joining"};}
  return new{stage="ready"};
 }
 [STAThread] static void Main(string[] args) {
  Console.InputEncoding=Encoding.UTF8;Console.OutputEncoding=new UTF8Encoding(false);
  if(args.Contains("--self-test")){
   if(HandRaised("Raise hand")!=false||HandRaised("Lower your hand (Ctrl+Shift+K)")!=true||HandRaised("Поднять руку")!=false||HandRaised("Опустити руку")!=true||HandRaised("Reactions")!=null||HandRaised("Lower all hands")!=null||!RaisedLabel("Руку піднято")||RaisedLabel("Поднять руку")){Environment.ExitCode=1;return;}
   if(NamedState("Камера выключена")!=false||NamedState("Выключить камеру")!=true||NamedState("Включить микрофон (Ctrl+Shift+M)")!=false||NamedState("Turn camera off")!=true||NamedState("Unmute microphone")!=false||NamedState("Камера")!=null||NamedState("Turn camera on or off")!=null||NamedState("Выбранный микрофон: открыть параметры микрофона")!=null||NamedState("Протестировать микрофон и динамик")!=null){Environment.ExitCode=1;return;}
   if(!DeviceCandidate("Включить микрофон (Ctrl+Shift+M)",false,true)||DeviceCandidate("Выбранный микрофон: открыть параметры микрофона",false,false)||DeviceCandidate("Протестировать микрофон и динамик",false,false)||DeviceCandidate("Включить камеру (Ctrl+Shift+O)",false,true)){Environment.ExitCode=1;return;}
   var scenes=new[]{
    new{j=false,sj=false,l=false,sl=false,c=false,m=false,b=false,want="other"},
    new{j=true,sj=false,l=false,sl=false,c=false,m=false,b=false,want="other"}, // Channel Join
    new{j=false,sj=false,l=false,sl=false,c=false,m=false,b=true,want="unknown-call"}, // Lobby words alone are not proof of ownership
    new{j=false,sj=false,l=true,sl=false,c=false,m=false,b=false,want="unknown-call"},
    new{j=true,sj=false,l=false,sl=false,c=true,m=false,b=false,want="unknown-call"},
    new{j=true,sj=true,l=false,sl=false,c=false,m=false,b=false,want="prejoin"},
    new{j=true,sj=false,l=false,sl=false,c=true,m=true,b=false,want="prejoin"},
    new{j=false,sj=false,l=true,sl=true,c=false,m=false,b=false,want="joined"},
    new{j=false,sj=false,l=true,sl=false,c=true,m=true,b=false,want="joined"},
    new{j=false,sj=false,l=true,sl=true,c=false,m=false,b=true,want="lobby"},
    new{j=false,sj=false,l=true,sl=false,c=true,m=true,b=true,want="lobby"},
    new{j=true,sj=true,l=true,sl=true,c=true,m=true,b=false,want="unknown-call"}
   };
   foreach(var s in scenes)if(Scene(s.j,s.sj,s.l,s.sl,s.c,s.m,s.b)!=s.want){Environment.ExitCode=1;return;}
   Console.WriteLine("{\"ok\":true,\"protocol\":1,\"deviceLabels\":9,\"deviceCandidates\":4,\"scenes\":12}");return;
  }
  string line;while((line=Console.ReadLine())!=null){try{if(line.Length>4096)throw new Exception();Console.WriteLine(Json.Serialize(Run(Json.Deserialize<Dictionary<string,object>>(line))));}catch{Console.WriteLine("{\"stage\":\"attention\",\"reason\":\"uia-unavailable\"}");}}
 }
}
