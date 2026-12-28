# Arnoldson Plumbing

A mobile-friendly website for plumbing service and supply inquiries across Middle Tennessee.

**Live website:** https://arnoldson-plumbing.late-silence-2482.workers.dev/

**Telephone:** (931) 219-7488

## Deploying

This is a plain HTML, CSS and JavaScript website; there are no dependencies or build steps. Cloudflare Workers deploys the GitHub repository using `npx wrangler deploy` and a static asset directory of `.`.

## Online inquiries with Formspree

The site is configured to submit inquiries to the Arnoldson Plumbing Inquiries form at `https://formspree.io/f/mqpbnaae`. Notifications are configured to go to Arnoldsonplumbing@gmail.com.

Manage submissions and notification settings in the [Formspree dashboard](https://formspree.io/forms/mqpbnaae/integration). A submission test should be verified in both the dashboard and receiving inbox after deployment.

The form ID is set in `contact.js`. No API keys, server, or database are required. The form requests a callback by email; it is not live chat.

## Search visibility

The homepage includes a descriptive title, meta description, canonical URL, Open Graph tags, organization structured data, robots.txt and sitemap.xml. Submit the sitemap in Google Search Console after verifying the property. If the site moves to a custom domain, update the canonical, Open Graph URLs, structured data, robots.txt and sitemap.xml.

## Photography

Illustrative, licensed stock photos from Pexels, not photographs of Arnoldson Plumbing personnel or completed jobs.

- Hero: Anıl Karakaya, existing licensed Pexels photograph.
- Repairs: [Sergei Starostin](https://www.pexels.com/photo/professional-plumber-installing-a-radiator-pipe-29226620/)
- Water heaters and fixtures: [Heiko Ruth](https://www.pexels.com/photo/plumber-repairing-power-source-7859953/)
- Supplies: [Nic Wood](https://www.pexels.com/photo/copper-pluming-fitting-28169591/)

[Pexels license](https://www.pexels.com/license/).
