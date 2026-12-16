# Creolytics

## Feature tracker (always)

`features.csv` is the owner's tracking record and is shared with the client. Whenever a feature is finished, changed, deployed or found broken, update it in the same
task, before saying the work is done.

- One row per feature, oldest first. Update the existing row instead of adding a second one.
- `Date`: the day the feature was completed, as YYYY-MM-DD.
- `How it works`: one to three short sentences in plain English, with no code or file names.
- `Portal`: Main website, Client portal, Analyst portal, Admin portal, Creator portal, or a combination.
- `Status`: `Working` only if it is live, its tests pass and nothing known stops it. Otherwise `Partly working` or `Not working yet`, with the reason in `What is pending`.
- `Live URL`: only an address you have checked opens. Leave it empty if the feature isn't deployed or has no page.
- Never put passwords, keys or customer data in it.
