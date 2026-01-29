import { google } from "googleapis";

export default async function handler(req, res) {

  const { step, text, candidateId, jobId, answers } = req.body;

  const auth = new google.auth.GoogleAuth({
    credentials: JSON.parse(process.env.GOOGLE_CREDS),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const sheets = google.sheets({ version: "v4", auth });

  // helper to read sheet
  async function read(range){
    const r = await sheets.spreadsheets.values.get({
      spreadsheetId: process.env.SHEET_ID,
      range
    });
    return r.data.values || [];
  }

  // helper to append
  async function append(range, values){
    await sheets.spreadsheets.values.append({
      spreadsheetId: process.env.SHEET_ID,
      range,
      valueInputOption: "RAW",
      requestBody:{ values:[values] }
    });
  }

  // ---------------- STEP 0: LOGIN ----------------
  if(step === 0){

    const rows = await read("Candidates!A:F");

    const found = rows.find(r =>
      r[2] === text || r[3] === text
    );

    if(!found){
      return res.json({
        reply:"Not registered. Enter valid email or phone.",
        step:0
      });
    }

    return res.json({
      reply:`Welcome ${found[1]}.\nChoose job id:\n1 Telecaller\n2 Java Developer\n3 Field Sales\n4 Frontend Dev\n5 Support`,
      candidateId:found[0],
      step:1
    });
  }

  // ---------------- STEP 1: JOB SELECT ----------------
  if(step === 1){

    const jobs = await read("Jobs!A:B");
    const job = jobs.find(j => j[0] === text);

    if(!job){
      return res.json({
        reply:"Invalid job id. Try again.",
        step:1
      });
    }

    const questions = await read("Questions!A:D");
    const qRow = questions.find(q => q[0] === text);

    return res.json({
      reply:`Starting interview for ${job[1]}.\nQuestion 1: ${qRow[1]}`,
      jobId:text,
      answers:[],
      step:2
    });
  }

  // ---------------- STEP 2/3/4: QUESTIONS ----------------
  if(step >= 2 && step <= 4){

    const ans = text.toLowerCase();

    if(ans !== "yes" && ans !== "no"){
      return res.json({
        reply:"Please type only yes or no",
        step
      });
    }

    const newAnswers = [...answers, ans];

    const questions = await read("Questions!A:D");
    const qRow = questions.find(q => q[0] === jobId);

    const qIndex = newAnswers.length;

    if(qIndex < 3){
      return res.json({
        reply:`Question ${qIndex+1}: ${qRow[qIndex+1]}`,
        answers:newAnswers,
        step:step+1
      });
    }

    // finished questions
    const result = newAnswers.every(a => a==="yes")
      ? "selected"
      : "rejected";

    await append("Applications!A:G", [
      Date.now(),
      candidateId,
      jobId,
      newAnswers[0],
      newAnswers[1],
      newAnswers[2],
      result
    ]);

    return res.json({
      reply:`Result: ${result.toUpperCase()} ✅\nThank you for applying.`,
      step:99
    });
  }

  return res.json({ reply:"Session finished." });
}
