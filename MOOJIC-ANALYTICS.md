# Moojic website analytics setup

Use the existing website GA4 stream `G-P5MR2CVDPM` and the new website GTM container `GTM-PTDJCW22`. The legacy container `GTM-WGQ8864` serves the previous implementation and is outside this change.

## Consent before release

Connect the approved consent-management platform (CMP) outside GTM. It must call `window.moojicAnalytics.setConsent(true)` only when analytics is permitted for the visitor under Moojic’s approved consent policy. Call `setConsent(false)` on refusal or withdrawal and supply the visitor’s stored decision on subsequent loads. The CMP owns disclosure, storage, the ability to withdraw, and the applicable regional policy. Review country-specific obligations with Moojic’s privacy owner. There is no consent banner or CMP adapter in this change.

The application defaults analytics and advertising consent to denied. The GTM script and manual events are blocked until an affirmative analytics decision. No Google iframe is included for browsers without JavaScript because the site has no way to establish consent in that case. The application leaves all advertising consent categories denied, even when analytics is allowed. On withdrawal it blocks new manual events and sets the Google Analytics disable flag for this measurement ID. Configure consent checks in GTM as well because a previously granted container can still be present in the document.

[Google basic consent mode](https://developers.google.com/tag-platform/security/guides/consent?consentmode=basic)

## GTM workspace configuration

1. Select the **GTM-PTDJCW22** web container. Audit its workspace for duplicate Google tags, GA4 configuration, page-view tags, advertising destinations, and existing consent templates. Use one **Google tag** with Tag ID `G-P5MR2CVDPM`. Use the Initialization trigger with an **additional consent requirement for `analytics_storage`**. For the production workspace, restrict analytics tags to the approved website hostname. Use Tag Assistant on the approved preview hostname before release.
2. In the Google tag configuration, set `send_page_view` to false. Use configuration parameters `page_location` and `page_referrer` from the data layer variables defined below so initialization does not use the unfiltered address. Confirm in Tag Assistant that the values resolve correctly. Keep advertising signals and personalization disabled and review connected destinations.
3. Create Data Layer Variables for `page_location`, `page_path`, and `page_referrer`. Create a Custom Event trigger named `moojic_page_view` with the same hostname and consent restrictions. Use a **Google Analytics: GA4 Event** tag with the existing measurement ID and event name `page_view`. Map the three parameters from those variables. Leave the first referrer empty and confirm the request does not substitute the raw browser referrer. Do not add an All Pages, History Change, or other second trigger to this event tag.
4. Review the web stream’s Enhanced Measurement settings with its owner. Turn off **Page changes based on browser history events** before enabling the manual tag. Keep automatic form interaction tracking off. Review other automatic collectors, Google tag destinations, cross-domain linking, and URL redaction before releasing. Confirm there is no raw query string or form data in any Analytics hit. Review effects on other consumers before saving shared stream settings.
5. In Tag Assistant, connect the approved protected preview in an authorized browser. With the CMP bridge in place, verify denied, granted, and withdrawn states. On initial home and nested service loads, link navigation, Back and Forward, and query/hash-only changes, verify the count and route fields. Verify each emitted `page_view` in GA4 DebugView using a test session. Use dummy form data only and confirm it never appears in GTM, GA4, or Analytics requests. Keep workspace publication and Vercel production promotion behind the founder’s approval.

[Google tag setup](https://support.google.com/tagmanager/answer/9442095) · [Manual GA4 page views](https://developers.google.com/analytics/devguides/collection/ga4/views)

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
