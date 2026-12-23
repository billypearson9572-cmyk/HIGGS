# The tracker

One Google Sheet in Billy's Drive, titled **Voltara Prospector Tracker**. It is
the memory of the whole system: who has been found, built for, pitched, chased
and closed. Lead data lives here and nowhere in the repository.

## Find or create it

1. `search_files` for the exact title.
2. If it does not exist, create it with `create_file`: title as above,
   `contentMimeType: "text/csv"`, and the header row below as `textContent`.
   Drive converts it to a Sheet.
3. Read it with `read_file_content` at the start of every run.

## Columns

```
slug,business,trade,town,legal_form,score,why,phone,email,sources,preview_url,status,first_pitched,last_touch,next_touch,touches,channel,notes
```

- `slug`: the key. Lowercase business name plus town, hyphenated.
- `why`: the specific, true sentence from qualifying.
- `sources`: URLs separated by spaces.
- `status`: one of `found`, `built`, `pitched`, `followed-up`, `replied`,
  `claimed`, `live`, `closed-no-reply`, `do-not-contact`, `taken-down`.
- Dates are `YYYY-MM-DD`.
- `touches`: how many messages Billy has actually sent, not how many drafts
  exist.

## Updating

Drafting is not sending. A lead moves to `built` when its preview is live and
its drafts exist. It only moves to `pitched` when Billy says he sent it, and
that is when `first_pitched`, `last_touch`, `next_touch` and `touches` are set.
At the start of a run, ask once which of the outstanding `built` leads he has
sent, and update them.

To write: take the full current sheet, merge your changes by `slug`, and write
the whole thing back with `update_file`. Never drop rows and never overwrite a
`do-not-contact`. If the write is refused, upload the merged CSV as a new dated
file, tell Billy which file is current, and say the original was not updated.

## Dedupe

Before qualifying a candidate, check the tracker for the same slug, the same
phone number, or the same business name in the same town. Any match means skip,
whatever its status.
