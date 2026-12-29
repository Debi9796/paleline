// Light that grazes a thing or goes through it. Both are part of the shared lighting (glsl.js), for PC and phones alike, without a single texture read
// rimAt: a thin light along the edge, where a surface turns away from you. s.rim is how much of it the surface wants (0 none, 1 cloth with loose fibres). It is made of light that is really there: the sky at that spot, and the sun when it stands behind the thing. Dark rooms give nothing
// thru: how the sun lights a thin sheet (a leaf, a sail). s.tr is 1 + the share of light that passes; below 1 the older, softer wrap for water and hair
export const RIM = `vec3 rimAt(Srf s,float nv,vec3 amb,float sun){float e=1.-nv,f=e*e;f*=f*(.45+.55*e)*smoothstep(-.30,.02,dot(s.n,-s.v));if(f<.004)return vec3(0.);float wet=uPass>.5?0.:max(uWx.x,0.),back=max(dot(s.v,uSun),0.),nl=dot(s.n,uSun);
 vec3 hue=mix(vec3(1.),s.a/max(max(s.a.r,max(s.a.g,s.a.b)),.02),.35);
 vec3 c=amb*(.30+.34*(s.n.y*.5+.5))*(1.+.7*wet);
 if(sun>0.)c+=uSunC*sun*smoothstep(-.12,.35,nl)*(.05+.42*back*back)*(1.+.5*wet);
 return c*hue*f*s.rim*s.ao;}
vec3 thru(Srf s,float nl){if(s.tr<=1.){float w=nl*.5+.5;return vec3(w*w);}float t=s.tr-1.,b=-nl;if(b<=0.)return vec3(nl*(1.-.25*t));
 vec3 h=s.a/max(max(s.a.r,max(s.a.g,s.a.b)),.02);float f=max(dot(s.v,uSun),0.);f*=f;f*=f;return mix(vec3(1.),h,.12)*t*(.30+.70*b)*smoothstep(0.,.10,b)*(.95+.75*f);}
`;
