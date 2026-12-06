; Each bit represents a required command, in declaration order. Accumulating
; errors for absent/non-string and blank commands must test every slot.
(set-logic QF_BV)
(declare-const strings (_ BitVec 5))
(declare-const nonblank (_ BitVec 5))
(define-fun errors () (_ BitVec 5) (bvor (bvnot strings) (bvnot nonblank)))
(assert (= errors #b00000))
(check-sat)
(assert (distinct (bvand strings nonblank) #b11111))
(check-sat)
