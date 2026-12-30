/* Motif 2.3 exports these but no longer declares them; the 1993 Table widget
   uses them. Passed with -include, so the upstream sources stay untouched. */
extern void _XmManagerEnter(), _XmManagerFocusIn(), _XmGadgetArm(),
    _XmGadgetActivate(), _XmManagerHelp(), _XmBulletinBoardReturn(),
    _XmBulletinBoardCancel(), _XmMoveObject(), _XmResizeObject();
#define XtInheritFocusMovedProc XmInheritFocusMovedProc
