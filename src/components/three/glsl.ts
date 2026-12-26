import * as THREE from 'three'

const vert = /* glsl */ `
varying vec2 vUv; varying float vDist;
void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position,1.); vDist = -mv.z; gl_Position = projectionMatrix * mv; }`

const base = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false } as const

/** Route line: draws itself up to uDraw metres and carries travelling pulses. */
export const routeMaterial = (color: string, spacing = 60) => new THREE.ShaderMaterial({
  ...base,
  uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uDraw: { value: 1e5 }, uOpacity: { value: 1 }, uSpacing: { value: spacing }, uFade: { value: 1e5 } },
  vertexShader: vert,
  fragmentShader: /* glsl */ `
  uniform vec3 uColor; uniform float uTime,uDraw,uOpacity,uSpacing,uFade; varying vec2 vUv; varying float vDist;
  void main(){
    if(vUv.x > uDraw) discard;
    float across = 1. - abs(vUv.y*2.-1.);
    float core = smoothstep(.0,.55,across);
    float q = fract(vUv.x/uSpacing - uTime*.35);
    float pulse = smoothstep(.72,1.,q);
    float a = core*(.42+pulse*.9)*uOpacity*(1.-smoothstep(uFade*.35,uFade,vUv.x));
    gl_FragColor = vec4(mix(uColor, vec3(1.), pulse*.45), a);
    #include <colorspace_fragment>
  }`,
})

/** Ground rings expanding from the tracked vehicle. */
export const ringMaterial = () => new THREE.ShaderMaterial({
  ...base,
  uniforms: { uColor: { value: new THREE.Color('#ffc020') }, uTime: { value: 0 }, uOpacity: { value: 1 } },
  vertexShader: vert,
  fragmentShader: /* glsl */ `
  uniform vec3 uColor; uniform float uTime,uOpacity; varying vec2 vUv;
  void main(){
    float r = length(vUv*2.-1.); float a = 0.;
    for(int i=0;i<2;i++){ float t = fract(uTime*.28+float(i)*.5); float w = max(fwidth(r)*1.6,.008);
      a += smoothstep(w,0.,abs(r-t))*(1.-t)*(1.-t); }
    gl_FragColor = vec4(uColor, a*uOpacity*step(r,1.));
    #include <colorspace_fragment>
  }`,
})

/** Vertical link from the vehicle to the sky with a pulse travelling up. */
export const beamMaterial = () => new THREE.ShaderMaterial({
  ...base,
  uniforms: { uColor: { value: new THREE.Color('#ffe09a') }, uTime: { value: 0 }, uOpacity: { value: 1 } },
  vertexShader: vert,
  fragmentShader: /* glsl */ `
  uniform vec3 uColor; uniform float uTime,uOpacity; varying vec2 vUv;
  void main(){
    float across = pow(1.-abs(vUv.x*2.-1.),2.);
    float p = fract(vUv.y*3.-uTime*.55); float pulse = smoothstep(.86,.98,p)*smoothstep(1.,.985,p);
    float a = across*(.16+pulse)*(1.-vUv.y)*uOpacity;
    gl_FragColor = vec4(uColor,a);
    #include <colorspace_fragment>
  }`,
})

/** Soft round light. Used for lamps instead of a full-screen bloom pass. */
export function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.12, 'rgba(255,255,255,.55)'); grad.addColorStop(0.4, 'rgba(255,255,255,.1)'); grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}
