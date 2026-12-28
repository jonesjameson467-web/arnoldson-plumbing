# Arnoldson Plumbing

Public plumbing service and supply inquiry website for Middle Tennessee.

- Live: https://arnoldson-plumbing.late-silence-2482.workers.dev/
- Phone: +1 (518) 318-2979
- Business email: Arnoldsonplumbing@gmail.com

## Deployment

Cloudflare Workers deploys from GitHub with `npx wrangler deploy`; no frontend build required. The checked-in Wrangler configuration serves static assets and routes `/api/inquiry` to a Worker. Its SQLite Durable Object enforces one submission per network IP every 15 seconds. A shared IP shares the cooldown. The website also shows a countdown.

The Worker validates requests and forwards them to the existing Formspree form. The destination can be overridden with the Worker secret `FORMSPREE_ENDPOINT`. The old public Formspree URL remains directly reachable; to prevent bypass, rotate it and disable the old form after testing the replacement. Formspree's own spam controls still apply.

## Accounts and reviews

Firebase project `arnoldson-plumbing-964f2` uses email/password and Google sign-in; email verification is required to read private history, edit contact settings and post reviews. The published Firestore rules control access. Never store private service account credentials in this public repository.

Customers can retain full submitted requests, view status and business replies, save contact details, and create or edit their own rating and review. Guests can opt into saving recent activity. Call link openings are not proof of completed calls. Guest request details remain in page memory until saved or dismissed. Guest call-link activity is session-scoped.

Business dashboard access requires verified Google sign-in with Arnoldsonplumbing@gmail.com. Administrators can update statuses, post in-account replies, and hide or restore reviews. Replies are not automatically emailed; Formspree delivers the initial inquiry. Public reviews have a limited display filter; raw public review documents are stored by Firebase, and the filter is not a comprehensive moderation system.

## Search visibility

The homepage has a descriptive title, meta description, canonical URL, Open Graph tags, organization structured data, robots.txt and XML sitemap. Submit the sitemap in Google Search Console after verifying the property. Update all canonical URLs and sitemap entries if moving to a custom domain.

## Photography

Illustrative, licensed stock photos from Pexels, not photographs of Arnoldson Plumbing personnel or completed jobs.

- Hero: Anıl Karakaya, existing licensed Pexels photograph.
- Repairs: [Sergei Starostin](https://www.pexels.com/photo/professional-plumber-installing-a-radiator-pipe-29226620/)
- Water heaters and fixtures: [Heiko Ruth](https://www.pexels.com/photo/plumber-repairing-power-source-7859953/)
- Supplies: [Nic Wood](https://www.pexels.com/photo/copper-pluming-fitting-28169591/)

[Pexels license](https://www.pexels.com/license/).

Google sign-in logo: official Google Identity branding asset.
