"use client"

type PatientProcedureRevealProps = {
  rootSelector: string
  itemSelector: string
}

// Scroll fade-ins on the procedure pages are switched off: every section is
// simply visible. Kept as a no-op so existing pages need no changes.
export function PatientProcedureReveal(props: PatientProcedureRevealProps) {
  void props
  return null
}
