# Services

One file for each outside service: Gemini and Instagram. So far it holds Gemini, the instructions for planning drawings, and the three ideas for a new video.

Gemini's free plan allows few requests a day for each model (20 for Gemini 3.8 Flash on 25 December 2026), and failed requests seem to count too. That is why the hidden retries of Google's SDK are switched off.

A connection to Gemini on which nothing arrives for 60 seconds gets cut. So answers are read piece by piece, and a model that stays silent is skipped at once while there is another one.

`write-storyboard.ts` turns a chosen idea into a storyboard, and `storyboard-job.ts` saves the result. To test the app without Gemini, copy a storyboard saved by `npm run drawing-test` to `out/sample-answers/storyboard.json`. While that file exists, the development app uses it for every new storyboard. Delete it afterwards.
