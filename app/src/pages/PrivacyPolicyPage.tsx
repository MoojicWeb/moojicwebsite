import SEO from '@/components/SEO';

export default function PrivacyPolicyPage() {
  return (
    <>
      <SEO
        title="Privacy Policy | Moojic"
        description="Learn how Moojic handles website enquiries, optional analytics and cookies, and how to manage your privacy choices."
        path="/privacy-policy"
        canonicalUrl="https://www.moojic.com/privacy-policy"
      />
      <article
        aria-labelledby="privacy-policy-title"
        className="mx-auto max-w-3xl px-6 pb-20 pt-28 text-white sm:pt-36"
      >
        <h1 id="privacy-policy-title" className="mb-3 font-poppins text-3xl font-bold sm:text-4xl">
          Privacy Policy
        </h1>
        <div className="space-y-7 text-base leading-relaxed text-white/80">
          <p>Moojic is operated by Adonta Mobility Solutions Pvt Ltd. This notice covers the Moojic website at www.moojic.com.</p>
          <section aria-labelledby="privacy-analytics">
            <h2 id="privacy-analytics" className="mb-2 font-poppins text-xl font-semibold text-white">Optional analytics</h2>
            <p>
              With your permission, we use Google Analytics 4 to understand which pages people visit and how
              they navigate the site. Google receives usage information and may set first-party analytics
              cookies to distinguish browsers and maintain sessions. Read more about{' '}
              <a className="text-pink-300 underline" href="https://policies.google.com/technologies/partner-sites">
                how Google uses information from sites that use its services
              </a>.
            </p>
          </section>
          <section aria-labelledby="privacy-choices">
            <h2 id="privacy-choices" className="mb-2 font-poppins text-xl font-semibold text-white">Your choices</h2>
            <p>
              Analytics is off until you select Accept All or enable Analytics and save your choice in Customize Preferences.
              Choose Reject All to keep it off. To withdraw consent, open Cookie preferences, turn Analytics off and
              select Save Preferences. Advertising consent remains denied. We keep your choice in your browser for
              up to 180 days before asking again.
            </p>
            <p>
              When you withdraw analytics consent, Moojic disables further analytics tracking in your browser and
              attempts to remove applicable website analytics cookies. Previously collected information is not automatically deleted.
            </p>
          </section>
          <section aria-labelledby="privacy-retention">
            <h2 id="privacy-retention" className="mb-2 font-poppins text-xl font-semibold text-white">Cookies and retention</h2>
            <p>
              The analytics cookies identified in website testing are <code>_ga</code>, which distinguishes browsers, and{' '}
              <code>_ga_P5MR2CVDPM</code>, which maintains session state.
            </p>
            <p>
              When you withdraw consent on www.moojic.com, the website attempts to remove those two cookies when
              they are scoped only to that host and set at the root path. Shared cookies scoped to moojic.com,
              cookies on other paths and unrelated cookies remain in place. You can manage remaining cookies in your browser settings.
            </p>
            <p>
              Our Google Analytics 4 property is configured to retain applicable event data for 2 months and applicable
              user data for 14 months. These settings apply to data stored by Google Analytics. Browser cookie expiration
              and the 180-day consent preference period are separate.
            </p>
          </section>
          <section aria-labelledby="privacy-enquiries">
            <h2 id="privacy-enquiries" className="mb-2 font-poppins text-xl font-semibold text-white">Enquiries and customer care</h2>
            <p>
              When you submit a website form, we receive your name, email address, message and request type,
              along with any company name, phone number or platform details you provide. We use these details
              to handle and respond to your enquiry or support request. The website sends the submission to our
              designated inbox through Twilio SendGrid.
            </p>
          </section>
          <section aria-labelledby="privacy-providers">
            <h2 id="privacy-providers" className="mb-2 font-poppins text-xl font-semibold text-white">Service providers</h2>
            <p>Vercel hosts the website, Sanity supplies website content, Twilio SendGrid delivers form submissions, and Google provides optional analytics.</p>
          </section>
          <section aria-labelledby="privacy-contact">
            <h2 id="privacy-contact" className="mb-2 font-poppins text-xl font-semibold text-white">Privacy contact</h2>
            <p>
              For questions about this notice or to make a request about your personal data, email{' '}
              <a className="text-pink-300 underline" href="mailto:info@moojic.com">info@moojic.com</a>.
            </p>
          </section>
        </div>
      </article>
    </>
  );
}
