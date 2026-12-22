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

## Client task sheet (always, with the tracker)

The client's task list is the Google Sheet `1QduEgXP92zlL908o6zHkt6TfuHlg3vPH3IvTC9aKTZg` (tab "Task Sheet", task text in column C). When you update `features.csv`, colour the matching task cell in column C, background only, never the text:

- Green `#d9ead3`: done and working.
- Yellow `#fff2cc`: built, but waiting on deployment, keys or approval.
- No colour: not done. Show the owner which cells you will colour before changing them.

Access: `gcloud auth print-access-token --impersonate-service-account=sheet-updater@creolytics.iam.gserviceaccount.com --scopes=https://www.googleapis.com/auth/spreadsheets`, then the Sheets API `batchUpdate` with `repeatCell` and `fields: userEnteredFormat.backgroundColor`.
