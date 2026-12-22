import * as T from '/NightWatch/vendor/three.module.js';

// Reconstruct view positions from the depth buffer. March only to visible geometry.
const fragmentShader=`
uniform sampler2D frameColor;
uniform sampler2D frameDepth;
uniform mat4 unproject;
uniform mat4 world;
uniform vec2 pixel;
uniform vec3 mist;
uniform float outside;
uniform float detail;
varying vec2 coord;
vec3 point(vec2 uv){
  float depth=texture2D(frameDepth,uv).x;
  vec4 p=unproject*vec4(uv*2.-1.,depth*2.-1.,1.);
  return p.xyz/p.w;
}
float occlusion(vec3 p){
  vec3 n=normalize(cross(dFdx(p),dFdy(p)));
  float radius=clamp(.35/max(.1,-p.z),pixel.y*2.,.055);
  float sum=0.;
  for(int i=0;i<12;i++){
    if(i>=6&&detail<.9)break;
    float a=float(i)*2.39996;
    vec2 offset=vec2(cos(a),sin(a))*radius*(.23+float(i)*.065);
    vec3 v=point(clamp(coord+offset,vec2(0.),vec2(1.)))-p;
    float distanceToSample=max(.0001,length(v));
    sum+=max(dot(n,v/distanceToSample)-.09,0.)*(1.-smoothstep(.08,.91,distanceToSample));
  }
  return min(.49,sum*(detail>.9?.17:.31));
}
float fogAlong(vec3 p){
  float span=min(length(p),115.);
  vec3 ray=normalize(mat3(world)*p);
  float integral=0.;
  float steps=detail>.9?10.:5.;
  for(int i=0;i<10;i++){
    if(float(i)>=steps)break;
    vec3 samplePos=world[3].xyz+ray*span*(float(i)+.5)/steps;
    float bank=.68+.21*sin(samplePos.x*.23+samplePos.z*.08)+.11*cos(samplePos.z*.41);
    integral+=bank*exp(-max(0.,samplePos.y)*.105);
  }
  return 1.-exp(-integral*span*.009/steps);
}
void main(){
  vec3 p=point(coord);
  vec3 col=texture2D(frameColor,coord).rgb;
  float ao=occlusion(p);
  if(p.z> -110.)col*=1.-ao;
  if(outside>.5)col=mix(col,mist,fogAlong(p));
  vec2 q=coord*2.-1.;
  col*=1.-.12*smoothstep(.36,1.82,dot(q,q));
  gl_FragColor=vec4(col,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const vertexShader=`
varying vec2 coord;
void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

function composite(renderer,camera,scene){
  const target=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  const uniforms={
    frameColor:{value:target.texture},frameDepth:{value:target.depthTexture},
    unproject:{value:camera.projectionMatrixInverse},world:{value:camera.matrixWorld},
    pixel:{value:new T.Vector2()},mist:{value:scene.fog.color},outside:{value:1},detail:{value:1}
  };
  const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const material=new T.ShaderMaterial({uniforms,fragmentShader,vertexShader,depthTest:false,depthWrite:false});
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  const size=new T.Vector2();
  return (high,indoors)=>{
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x,size.y);
    uniforms.pixel.value.set(1/size.x,1/size.y);
    uniforms.outside.value=indoors?0:1;uniforms.detail.value=high?1:.5;
    renderer.setRenderTarget(target);renderer.render(scene,camera);
    renderer.setRenderTarget(null);renderer.render(screen,ortho);
  };
}

function qualityControl(renderer){
  const selector=document.getElementById('render-tier');
  const label=document.getElementById('render-status');
  const tiers=['low','medium','high'];
  let index=1,total=0,frames=0,fast=0,slow=0;
  function apply(value){
    index=value;frames=0;total=0;fast=0;slow=0;
    const scale=[.78,1,1.4][index];
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,scale));
    renderer.shadowMap.needsUpdate=true;
    label.textContent=['Performance · distance fog','Balanced · volumetric fog + AO','Cinematic · detailed fog + AO'][index];
  }
  selector.onchange=()=>apply(selector.value==='auto'?1:tiers.indexOf(selector.value));
  selector.onchange();
  return ms=>{
    if(selector.value!=='auto'||ms<=0)return index;
    slow=ms>350?slow+1:0;
    if(slow>=5&&index>0)apply(0);
    total+=ms;
    if(++frames<60)return index;
    const average=total/frames;
    frames=0;total=0;
    fast=average<20?fast+1:0;
    if(average>38&&index>0)apply(index-1);
    if(fast>=3&&index<2)apply(index+1);
    return index;
  };
}

export function winterLight({scene,camera,renderer,moon,warmth,ambient,reduced}){
  const post=composite(renderer,camera,scene);
  const quality=qualityControl(renderer);
  const midnight=new T.Color(0x172c48),evening=new T.Color(0x876653),morning=new T.Color(0x99abc0);
  const ember=new T.Color(0xff9760),sun=new T.Color(0xffda9a);
  const night=new T.Color(0x7d9dc9),day=new T.Color(0xffe6c4);
  let phase=null,previous=0,shadowUpdate=0;
  return (now,next,indoors,training)=>{
    const ms=previous?now-previous:0;previous=now;
    const tier=quality(ms);
    const blend=1-Math.exp(-Math.min(ms,100)*.0025);
    phase=phase===null||reduced?next:T.MathUtils.lerp(phase,next,blend);
    const dusk=1-T.MathUtils.smoothstep(phase,0,.42);
    const dawn=T.MathUtils.smoothstep(phase,.58,1);
    scene.fog.color.copy(midnight).lerp(evening,dusk).lerp(morning,dawn);
    if(training)scene.fog.color.lerp(evening,.31);
    scene.fog.density=indoors?.002:.0085-dawn*.003;
    moon.position.set(-32+phase*58,22+Math.sin(phase*Math.PI)*23,26);
    moon.color.copy(night).lerp(day,dawn);
    moon.intensity=1.63+dawn*1.7+dusk*.72;
    warmth.color.copy(ember).lerp(sun,dawn);
    warmth.intensity=.13+dusk*1.5+dawn*.98;
    ambient.intensity=.71+dawn*.58+dusk*.21;
    scene.environmentIntensity=indoors?.14:.17+.18*dawn+.11*dusk;
    renderer.toneMappingExposure=indoors?1.39:1.08;
    if(now-shadowUpdate>[650,155,66][tier]){
      shadowUpdate=now;renderer.shadowMap.needsUpdate=true;
    }
    if(tier===0)renderer.render(scene,camera);
    else post(tier===2,indoors);
  };
}
