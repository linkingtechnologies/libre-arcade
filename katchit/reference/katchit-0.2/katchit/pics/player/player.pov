#include "colors.inc"
#include "shapes.inc"
#include "textures.inc"

global_settings {
	assumed_gamma 1.8
}

  camera {
    location <0, 3, -3>
    look_at  <0, 0, 0>
    aperture 0.4
  }

#declare FINISH = finish {
                ambient 0.3
                diffuse 0.6
                reflection 0.5
                specular 1
                phong 0.75
                phong_size 25
                metallic
                }             
// =========================================
// The blob
// =========================================

blob {
  threshold .65
  sphere { < 0, 2*abs(clock-0.5)+1, 0 > , .8, 1 // the upper sphere
	texture {
	FINISH
	pigment {Pink} } 
	} 

  sphere { < 0, 3*abs(clock-0.5), 0 > , 1.2, 1 // the middle sphere
	texture {
	FINISH
	pigment {Blue} } 
	} 

  sphere { < 0, 0, 0 >, 4 - 3*abs(clock-0.5) , 1 // the bottom sphere 
	texture {
	FINISH
	pigment {Coral} } 
	} 

  finish { phong 1 }              
  translate < 0, -0.4, 0 >
  scale < 1.4, 0.8, 1 >
}         

// =========================================
  light_source { <2, 4, -3> color White}
                                        
