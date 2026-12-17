# Moojic website analytics setup

Use the existing website GA4 stream `G-P5MR2CVDPM` and the new website GTM container `GTM-PTDJCW22`. The legacy container `GTM-WGQ8864` serves the previous implementation and is outside this change.

## Consent before release

The site’s consent panel is the source of the visitor’s decision. Its browser-local `moojic.cookie-consent` record contains `analytics`, an epoch-millisecond `timestamp`, and `policyVersion`. The current version is `1`, with a proposed 180-day maximum age for both acceptance and refusal. Missing, malformed, expired and version-mismatched records require a new decision. When storage is unavailable, the decision applies to the current visit. Increment the policy version when an approved change requires renewed consent.

The head bootstrap blocks GTM until an affirmative analytics choice and a known page. The GTM consent template below must apply the native defaults and current state before acknowledging the decision. The application holds its first page view and leaves the GA4 disable flag on until the current decision is acknowledged. Withdrawal stops new app events immediately and sends a consent-change signal to the loaded container. For an authorized GTM workspace, use native consent APIs as the sole writer of Google consent state. Remove the older queued `gtag` consent wiring if a workspace copied it.

Before production, the privacy owner should approve the notice and relevant privacy disclosures, confirm applicable regions and the preference retention period, and review existing GA cookies and their scope on withdrawal. The component does not remove historical cookies. Confirm that withdrawn consent results in zero subsequent analytics or advertising requests in the live container. Keep Vercel protection in place for preview testing and obtain founder approval before production.

[Google basic consent mode](https://developers.google.com/tag-platform/security/guides/consent?consentmode=basic)

## GTM workspace configuration

1. In **GTM-PTDJCW22**, create a consent template with an `initialize` checkbox and the code below. Grant permission to execute only the two named window functions and to write the four consent types shown. Use two tags from the template. Check `initialize` for the **Consent Initialization – All Pages** tag. Leave it unchecked for the **Custom Event** tag triggered by `moojic_consent_change`. Neither consent-management tag should require analytics consent. Remove conflicting consent writers and tags before enabling this configuration.
2. Use one **Google tag** for `G-P5MR2CVDPM`, with **Additional Consent Checks → Require `analytics_storage`**, **Once per page**, and `send_page_view` set to false. Use it as the setup tag in the page-view tag’s **Tag Sequencing**, with no separate page-view or history trigger. Map `page_location` and `page_referrer` from the variables below. Verify the Google tag is initialized by the first eligible event, including after a withdrawal followed by re-grant.
3. Create Version 2 Data Layer Variables for `page_location`, `page_path`, and `page_referrer`. Create a **Google Analytics: GA4 Event** tag for `G-P5MR2CVDPM` named `page_view`, with a Custom Event trigger for `moojic_page_view` and an additional `analytics_storage` requirement. Restrict the event trigger to the approved hostname, using only the protected preview hostname while testing. Map the three fields from their variables. Confirm an empty first referrer does not substitute the raw browser referrer. Use this event as the only manual page-view sender.
4. Review the web stream’s Enhanced Measurement settings with its owner. Turn off **Page changes based on browser history events** before enabling the manual tag. Keep automatic form interaction tracking off. Review other automatic collectors, Google tag destinations, cross-domain linking, and URL redaction before releasing. Confirm there is no raw query string or form data in any Analytics hit. Review effects on other consumers before saving shared stream settings.
5. In Tag Assistant, connect an authorized browser to the protected preview using an unpublished GTM workspace draft. The first `moojic_page_view` must see the consent update before firing. Verify denial, grant and withdrawal. Check the home and nested routes, Back and Forward, reloads and query/hash-only changes. Use a test session in GA4 DebugView and confirm only sanitized page fields are sent. Keep workspace publication and Vercel production promotion behind the founder’s approval.

```javascript
const callInWindow = require('callInWindow');
const setDefaultConsentState = require('setDefaultConsentState');
const updateConsentState = require('updateConsentState');
const denied = {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied'
};

if (data.initialize) setDefaultConsentState(denied);
const current = callInWindow('moojicAnalytics.getConsent');
if (current && current.analytics === true) {
  updateConsentState({
    analytics_storage: 'granted',
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied'
  });
  callInWindow('moojicAnalytics.confirmConsent', current.revision);
} else {
  updateConsentState(denied);
}
data.gtmOnSuccess();
```

[Google’s native consent APIs](https://developers.google.com/tag-platform/tag-manager/templates/consent-apis) · [Manual GA4 page views](https://developers.google.com/analytics/devguides/collection/ga4/views)

## Event measurement plan

Only the page-view data layer event is implemented. The interactions below are a measurement plan for a later release.

| GA4 event | Trigger to implement | Allowed parameters and interpretation |
|---|---|---|
| `page_view` | GTM maps `moojic_page_view` on the initial eligible route and each distinct committed pathname, including Back and Forward. | Query strings and fragments are removed. Same-path changes, React rerenders, and repeated consent callbacks do not add another view. The virtual referrer can be the previous consented path. Initial referrer and query-based attribution are deliberately omitted. |
| `generate_lead` | After the existing contact submission has an OK response from `/api/contact` **and** JSON `success === true`. The API returns that result after SendGrid accepts the message. Count once per accepted inquiry. | Allowlisted `form_type` and `placement` only. Keep customer-care requests distinct from sales leads. A click, validation pass, request attempt, failed response, or accepted email delivery alone is not evidence of a qualified lead. |
| `service_interaction` | An intentional click on an approved service card, demo link, or service CTA. | Allowlisted `service_id` and `placement`. Treat as engagement, separate from leads. |
| `sample_play_start` | First transition to the audio element’s `playing` event after a user-initiated start with a real audio source. Dedupe pause/resume, buffering events, and automatic transitions for that playback attempt. | Allowlisted `store_type` and `mood`. Exclude simulated playback, rejected play attempts, and raw media URLs. |
| `phone_click` | Intentional activation of an existing `tel:` link. No such link was found in the audited contact panels. | Allowlisted `placement` only. Exclude the phone number and link URL. A click does not measure a connected call. |
| `email_click` | Intentional activation of an existing `mailto:` link. No such link was found in the audited contact panels. | Allowlisted `placement` only. Exclude the address, subject, body and link URL. A click does not measure a sent email. |

Exclude all names, addresses, phone numbers, email addresses, messages, company names entered on forms, free text, form fields, PII-derived identifiers, provider responses, and raw URL query strings from analytics events. Do not mark planned interaction events as key events until the owner confirms the business meaning and verifies the event.
