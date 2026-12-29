#include "colors.inc"
#include "shapes.inc"
#include "textures.inc"

global_settings {
	assumed_gamma 1.0
}

  camera {
    location <0, 2, -3>
    look_at  <0, 0, 0>
    aperture 0.4
  }
      
// =========================================
// The oscillating Linux(TM)(R)  penguin
// =========================================

plane {
    <0,0,-1>, 0
texture { 
	pigment {	
    		image_map {
      		gif "linux-penguin.gif"
		once
		transmit 254, 1.0
    		}
	scale 4.5
	translate <-2, -3, 0>
  	}
	finish {
                ambient 0.6
                diffuse 0.6
                reflection 0.5
                specular 1
                phong 0.75
                phong_size 25
                metallic
                }            
 }
 rotate < 0, 0, -20 - 80*(abs(clock-0.5)-0.5) >
}

// =========================================
  light_source { <2, 4, -3> color White}
                                        
