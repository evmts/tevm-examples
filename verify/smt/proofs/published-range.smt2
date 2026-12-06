; Every successful parse of a TEVM caret comparator starts with a literal
; caret. No assumption on the remaining semver grammar is needed for exclusion.
(set-logic QF_SLIA)
(declare-const version String)
(define-fun range () String (str.++ "^" version))
(check-sat)
(assert (or (str.prefixof "workspace:" range) (str.prefixof "link:" range)
            (str.prefixof "file:" range) (str.prefixof "~" range) (= range "latest")))
(check-sat)
