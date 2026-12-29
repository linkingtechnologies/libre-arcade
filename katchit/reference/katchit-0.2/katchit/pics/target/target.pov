#include "colors.inc"
#include "shapes.inc"
#include "textures.inc"

global_settings {
	assumed_gamma 1.0
}

  camera {
    location <0, 0, -3>
    look_at  <0, 0, 0>
    aperture 0.4
  }
      
// =========================================
// 4 bars 
// =========================================
#declare INNER=0.3
#declare OUTER=2.0
#declare TEXTURE_SCALE=0.5

#declare FINISH = finish {
                ambient 0.3
                diffuse 0.6
                reflection 0.5
                specular 1
                phong 0.75
                phong_size 25
                metallic
                }                    

cylinder {
    <INNER, 0, 0>,     // Center of one end
    <OUTER, 0, 0>,     // Center of other end
    0.1            // Radius    
    texture { FINISH pigment {checker White, Red} scale TEXTURE_SCALE}
  }

cylinder {
    <-INNER, 0, 0>,     // Center of one end
    <-OUTER, 0, 0>,     // Center of other end
    0.1            // Radius    
    texture { FINISH pigment {checker White, Red} scale  TEXTURE_SCALE}
  }

cylinder {
    <0, INNER, 0>,     // Center of one end
    <0, OUTER, 0>,     // Center of other end
    0.1            // Radius    
    texture { FINISH pigment {checker White, Red} scale  TEXTURE_SCALE}
  }

cylinder {
    <0, -INNER, 0>,     // Center of one end
    <0, -OUTER, 0>,     // Center of other end
    0.1            // Radius    
    texture { FINISH pigment {checker White, Red} scale  TEXTURE_SCALE}
  }

// =========================================
// The moving circle
// =========================================

 torus { 0.5 + 1.5*abs(clock-0.5) , 0.1        // major and minor radius
    rotate -90*x      // so we can see it from the top
    texture { FINISH pigment {checker White, Red} scale  TEXTURE_SCALE}
  }


// =========================================
  light_source { <2, 4, -3> color White}
                                        
