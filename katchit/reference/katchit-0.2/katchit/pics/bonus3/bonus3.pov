#include "colors.inc"
#include "shapes.inc"
#include "textures.inc"

global_settings {
	assumed_gamma 2.2
}

  camera {
    location <0, 3, -3>
    look_at  <0, 0, 0>
    aperture 0.4
  }

#declare COLOR_COIN = BrightGold
#declare COLOR_DOLLAR = Silver
#declare FINISH = finish {
		ambient 0.3
		diffuse 0.6
		reflection 0.5
		specular 1
		phong 1
		phong_size 25
		metallic
		}

// =========================================
// The $
// =========================================
 text {
    ttf "timrom.ttf",
    "$",
    0.1, 0
   texture {
	FINISH
      	pigment { color COLOR_DOLLAR }
    	}
   scale 5
   translate < -1, -2.3, -1 >
  }

// =========================================
// The golden coins spinning around the $
// =========================================
  cylinder { < 0, 0, 0 > < 1, 0, 0 >  0.5
    	texture {
		FINISH
      		pigment { color COLOR_COIN }
    		}
	scale < 0.15, 0.8, 0.8 >
    	rotate 35*z
	translate < 1, 0, 0>
	rotate 360*clock*y  
	translate < 0, 1.15, 0>
  }

  cylinder { < 0, 0, 0 > < 1, 0, 0 >  0.5
    	texture {
		FINISH
      		pigment { color COLOR_COIN }
    		}
	scale < 0.15, 0.8, 0.8 >
    	rotate 35*z
	translate < 1, 0, 0>
	rotate (360*clock+180)*y  
	translate < 0, 1.15, 0>
  }

  cylinder { < 0, 0, 0 > < 1, 0, 0 >  0.5
    	texture {
		FINISH
      		pigment { color COLOR_COIN }
    		}
	scale < 0.15, 0.8, 0.8 >
    	rotate 35*z
	translate < 1, 0, 0>
	rotate 180*clock*y  
	translate < 0, 1.15, 0>
  }

  cylinder { < 0, 0, 0 > < 1, 0, 0 >  0.5
    	texture {
		FINISH
      		pigment { color COLOR_COIN }
    		}
	scale < 0.15, 0.8, 0.8 >
    	rotate 35*z
	translate < 1, 0, 0>
	rotate (180*clock+180)*y  
	translate < 0, 1.15, 0>
  }

  cylinder { < 0, 0, 0 > < 1, 0, 0 >  0.5
    	texture {
		FINISH
      		pigment { color COLOR_COIN }
    		}
	scale < 0.15, 0.8, 0.8 >
    	rotate 35*z
	translate < 1, 0, 0>
	rotate 540*clock*y  
	translate < 0, 1.15, 0>
  }

  cylinder { < 0, 0, 0 > < 1, 0, 0 >  0.5
    	texture {
		FINISH
      		pigment { color COLOR_COIN }
    		}
	scale < 0.15, 0.8, 0.8 >
    	rotate 35*z
	translate < 1, 0, 0>
	rotate (540*clock+180)*y  
	translate < 0, 1.15, 0>
  }

// ============================================
  light_source { <2, 4, -3> color White}
                                        
