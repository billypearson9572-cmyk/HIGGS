# Outreach

Everything here is a draft for Billy to read, edit and send himself.

## Voice

- Peer to peer. A good tradesperson is busy doing the work, which is exactly why
  the website never got done. That is not a failing and the message must never
  read as if it were.
- Specific. The first line names something true that only applies to them.
- Short. Under 90 words for the first email. Mix a couple of short sentences
  with one longer one. Nobody scrolls a cold email.
- Plain UK English. No em dashes, no exclamation marks, no "I hope this finds
  you well", no "quick question", no agency words.
- One ask, stated plainly.
- No claims about results, rankings or revenue. The preview is the proof.

## Every email must have

- A subject that is about them, not us. Lowercase is fine.
- The preview link on its own line.
- Who it is from: Billy Pearson, Voltara Digital, voltaradigital.com.
- An opt-out line: "Not for you? Reply 'no thanks' and I'll take the page down
  and won't email again."
- Nothing attached.

Save with the Gmail `create_draft` tool: `to` is the published business
address, plain `body`, `includeSignature: true`. Record the draft's view link
for the report.

## Touch 1: the preview (day 0)

Pattern, not a script. Rewrite it for each business.

```
Subject: a website for <Business>

Hi <first name if their listing gives one, otherwise "there">,

<One true, specific observation from qualifying. e.g. "Searched for a sweep in
Otley this morning and you came up top on reviews, but the only place to find
you is the Facebook page.">

So I built you a site. It's live here:
<preview url>

It's yours if you want it. It comes as part of a £300 a month plan that also
answers your enquiries and texts back the calls you miss while you're on a job.
No setup fee, no contract.

Worth a look? Reply and I'll ring you whenever suits.

Billy Pearson
Voltara Digital · voltaradigital.com

Not for you? Reply "no thanks" and I'll take the page down and won't email again.
```

## Touch 2: the nudge (day 3)

Reply on the same thread. Two or three lines. Add one new thing, usually the
detail they would care about most on the preview ("put your number as a
tap-to-call button at the top, since most people looking for a locksmith are on
their phone outside a door"). Same link. Same opt-out.

## Touch 3: the close-out (day 8)

Two lines. Say the page stays up until a named date about a week out, then it
comes down, and that a reply either way is welcome. After that date, take it
down and mark `closed-no-reply`. Do what the message said.

## WhatsApp / text version

Only for limited companies with a published business mobile, or anyone who has
already replied. Under 50 words:

```
Hi, Billy from Voltara Digital. I built <Business> a website, it's live here:
<preview url>
Yours if you want it, part of a £300/mo plan that also handles your enquiries.
Happy to ring if easier. Reply STOP and I'll leave you be.
```

## Call opener (30 seconds)

```
Hi, is that <name / the owner>? It's Billy from Voltara Digital, I'll be quick.
I was looking for a <trade> in <town>, saw your reviews, and noticed
<the observation>. So I've actually built you a website already. Can I text or
email you the link so you can see it? No obligation, if you don't like it I'll
take it down.
```

Then stop talking. If they say yes, the link goes by whichever route they pick,
and that counts as them asking for it.

## Letter / drop-in note (sole traders)

Five lines on one side of a card: the observation, "I built you a website",
the preview URL written short enough to type, the plan in one sentence, Billy's
name and number. Give Billy the text; he prints or writes it.

## Replies

When Billy pastes a reply, draft the response and update the tracker:

- Interested: thank them, answer what they asked and nothing more, offer two
  call slots or the booking link if `siteConfig.bookingUrl` is set.
- Price question: £300 a month, no setup fee, no contract, site included. Don't
  discount in a draft; that is Billy's call.
- "How did you get my details": straight answer, the public listing it came from.
- No: one line thanking them, confirm the page is coming down, take it down,
  mark `do-not-contact`.
