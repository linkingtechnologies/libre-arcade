/*
   ce fichier contient les variables globales connues par C et TCL
*/
extern char * levelname ;
extern char * awstr ;

/* protos */
int setlevel( ClientData , Tcl_Interp * , int , char ** ) ;
int computer_play( ClientData , Tcl_Interp * , int , char ** ) ;
int computer_rand_play( ClientData , Tcl_Interp * , int , char ** ) ;
int human_play( ClientData , Tcl_Interp * , int , char ** ) ;
