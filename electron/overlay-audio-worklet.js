class OverlayPcmProcessor extends AudioWorkletProcessor {
  constructor(){
    super();
    this.samples=new Int16Array(1024);
    this.used=0;
  }
  process(inputs){
    const input=inputs[0]?.[0];
    if(!input)return true;
    for(const value of input){
      this.samples[this.used++]=Math.round(Math.min(1,Math.max(-1,value))*32767);
      if(this.used===this.samples.length){
        this.port.postMessage(this.samples,[this.samples.buffer]);
        this.samples=new Int16Array(1024);
        this.used=0;
      }
    }
    return true;
  }
}
registerProcessor('overlay-pcm',OverlayPcmProcessor);
