'use client'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { journey } from './journeyState'
import { smooth } from './math'

/**
 * Everything drawn over the whole picture: the blackout, and the cloud the camera flies through
 * on its way down from space, which hides the change of place.
 */
export function Veil() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { uAmount: { value: 0 }, uTravel: { value: 0 }, uAspect: { value: 1 }, uDark: { value: 0 }, uHole: { value: 0 }, uTruck: { value: new THREE.Vector2() } },
    vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: /* glsl */ `
    uniform float uAmount,uTravel,uAspect,uDark,uHole; uniform vec2 uTruck; varying vec2 vP;
    float hash(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
    float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+7.1; a*=.5; } return s; }
    void main(){
      if(uAmount<.002){
        if(uDark<.002||uHole>.999) discard;
        // darkness with a pool of light growing out of the truck
        float R=uHole*3.6,d=length(vec2((vP.x-uTruck.x)*uAspect,vP.y-uTruck.y));
        float a=uDark*mix(1.,smoothstep(R-.5,R+.12,d),step(.0001,uHole)), edge=exp(-pow((d-R)/.018,2.))*smoothstep(0.,.05,uHole)*(1.-uHole)*uDark;
        gl_FragColor=vec4(vec3(.002,.002,.002)*(1.-edge)+vec3(.05,.28,.9)*edge, max(a,edge*.35));
        #include <colorspace_fragment>
        return;
      }
      vec2 p=vec2(vP.x*uAspect,vP.y);
      // two cloud layers rushing outwards: each grows, fades and restarts further away
      float c=0.; for(int i=0;i<2;i++){ float t=fract(uTravel+float(i)*.5); c+=fbm(p*mix(5.,.7,t)+float(i)*19.)*sin(t*3.1416); }
      vec3 cloud=mix(vec3(.02,.02,.021),vec3(.12,.115,.115),smoothstep(.2,.85,c));
      float a=smoothstep(1.-uAmount*1.25,1.35-uAmount*1.25,c*.75+.18);
      gl_FragColor=vec4(cloud, max(a*min(1.,uAmount*3.),smoothstep(.8,.97,uAmount)));
      #include <colorspace_fragment>
    }`,
  }), [])
  const truck = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => () => material.dispose(), [material])
  useFrame(({ size, camera }) => {
    const u = material.uniforms, j = journey
    const down = j.act === 1 ? smooth(0.84, 0.99, j.space) : j.act === 2 ? 1 - smooth(0.02, 0.55, j.phase) : 0
    u.uAmount!.value = down
    // tied to scroll, so scrolling back up flies back out
    u.uTravel!.value = j.act === 1 ? j.space * 7 : 7 + j.phase * 1.6
    u.uAspect!.value = size.width / size.height
    // the lamps catch once more before they die: one dip, never a strobe
    const d = j.dark
    u.uDark!.value = 0.988 * (d < 0.25 ? d * 3.4 : d < 0.45 ? 0.85 - (d - 0.25) * 2 : Math.min(1, 0.45 + (d - 0.45) * 2.4))
    u.uHole!.value = j.reveal
    truck.set(0, 2, -5).project(camera)
    ;(u.uTruck!.value as THREE.Vector2).set(truck.x, truck.y)
  })
  return <mesh material={material} frustumCulled={false} renderOrder={999}><planeGeometry args={[2, 2]} /></mesh>
}
