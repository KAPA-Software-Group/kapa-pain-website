"use client"

import Script from "next/script"

export function HushmailReferralForm() {
  return (
    <section className="referral-embed" aria-labelledby="secure-referral-form">
      <div
        className="hushmail-form-container referral-embed-frame"
        data-secure-form="precisioncare-4137"
        data-secure-form-transparent-background="true"
      />

      <Script
        id="hushmail-referral-form-script"
        src="https://hushforms.com/f/public/javascript/embed-hush-form.js"
        strategy="afterInteractive"
      />
    </section>
  )
}
