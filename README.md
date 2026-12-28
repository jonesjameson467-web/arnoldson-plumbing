# Arnoldson Plumbing

A mobile-friendly website for plumbing service and supply inquiries across Middle Tennessee.

**Live website:** https://arnoldson-plumbing.late-silence-2482.workers.dev/

**Telephone:** (931) 219-7488

## Deploying

This is a plain HTML, CSS and JavaScript website; there are no dependencies or build steps. Cloudflare Workers deploys the GitHub repository using `npx wrangler deploy` and a static asset directory of `.`.

## Online inquiries with Formspree

1. Create a Formspree form and verify the notification email, Arnoldsonplumbing@gmail.com.
2. Copy the form ID from the endpoint (`https://formspree.io/f/FORM_ID`).
3. In `contact.js`, replace the empty string in `const FORM_ID = '';` with the actual ID and commit the change.
4. After deployment, submit a clearly labeled test inquiry and confirm receipt in the Formspree dashboard and inbox.

Until a form ID is configured, the online inquiry form and its links are hidden. The telephone link always works independently. The form is an email-based callback request, not live chat. No API keys, server or database are required.

## Search visibility

The homepage includes a descriptive title, meta description, canonical URL, Open Graph tags, organization structured data, robots.txt and sitemap.xml. Submit the sitemap in Google Search Console after verifying the property. If the site moves to a custom domain, update the canonical, Open Graph URLs, structured data, robots.txt and sitemap.xml.

## Photography

Illustrative, licensed stock photos from Pexels, not photographs of Arnoldson Plumbing personnel or completed jobs.

- Hero: Anıl Karakaya, existing licensed Pexels photograph.
- Repairs: [Sergei Starostin](https://www.pexels.com/photo/professional-plumber-installing-a-radiator-pipe-29226620/)
- Water heaters and fixtures: [Heiko Ruth](https://www.pexels.com/photo/plumber-repairing-power-source-7859953/)
- Supplies: [Nic Wood](https://www.pexels.com/photo/copper-pluming-fitting-28169591/)

[Pexels license](https://www.pexels.com/license/).
