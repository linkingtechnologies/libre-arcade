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
// =========================================
// The Fire inside the spinning torus
// =========================================
#declare SEED = seed(clock*10000)
  sphere { 0, 1
    pigment { color rgbt <1, 1, 1, 0.9> } // a non 0 transparency is needed for mask
    halo {
      emitting
      spherical_mapping
      linear
      turbulence 1
      color_map {
        [ 0 color rgbt <1, 0, 0, 1> ]
        [ 1 color rgbt <1, 1, 0, -1> ]
      }
      frequency 2+rand(SEED)
      samples 40 
    }
    scale 1 + abs(clock-0.5)
    hollow
  }
// =========================================
// Two colored spinning TORUS
// =========================================
#declare TORUS_COLOR=Yellow

  torus { 1.0, 0.15
    rotate -90*x
    texture {
	finish {
		ambient 0.3
		diffuse 0.6
		}
      pigment { color TORUS_COLOR }
    }
	scale 1.6
	rotate <360*clock,360*clock,30>  
  }

  torus { 1.0, 0.15
    rotate -90*x
    texture {
	finish {
		ambient 0.3
		diffuse 0.6
		}
      pigment { color TORUS_COLOR }
    }
	scale 1.6
	rotate <30,360*clock,360*clock>  
  }

// =========================================
// One glass spinning TORUS
// =========================================
//  torus { 1.0, 0.15
//    rotate -90*x
//    texture {
//              Glass3
//    }
//	scale 1.6
//	rotate <360*clock,30, 360*clock>
//  }


// ============================================
  light_source { <2, 4, -3> color White}
                                        
