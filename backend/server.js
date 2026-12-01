
import express from "express";
import cors from "cors";
import multer from "multer";
import dotenv from "dotenv";
import sharp from "sharp";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

const categories = [
  "Layout",
  "Typography",
  "Colour Contrast",
  "Accessibility",
  "UX",
];

const MODEL = process.env.OLLAMA_MODEL || "qwen2.5vl:3b";
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/png", "image/jpeg", "image/webp"];

    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Please upload a PNG, JPEG or WEBP image."));
    }
  },
});

// Health check
app.get("/api/health", async (req, res) => {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/tags`);

    if (!response.ok) {
      return res.status(503).json({
        ok: false,
        mode: "local-ai",
        error: "Ollama is not responding properly.",
      });
    }

    const data = await response.json();

    const modelAvailable = data.models?.some(
      (model) => model.name === MODEL || model.name.startsWith(`${MODEL}:`)
    );

    res.json({
      ok: true,
      mode: "local-ai",
      model: MODEL,
      ollamaConnected: true,
      modelAvailable,
    });
  } catch (err) {
    res.status(503).json({
      ok: false,
      mode: "local-ai",
      error: "Cannot connect to Ollama. Make sure Ollama is running.",
    });
  }
});

// UI screenshot analysis
app.post("/api/analyze", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        error: "Please upload an image to analyze.",
      });
    }

    const resizedImage = await sharp(req.file.buffer)
  .resize({
    width: 768,
    height: 768,
    fit: "inside",
    withoutEnlargement: true,
  })
  .jpeg({ quality: 75 })
  .toBuffer();

const base64 = resizedImage.toString("base64");

    const prompt = `
You are an expert UI/UX designer, usability analyst and accessibility reviewer.

Analyze the ACTUAL uploaded website screenshot carefully.

User-provided context:
${req.body.context || "No context provided."}

Analyze these five categories:

1. Layout:
Spacing, alignment, grouping, visual balance, grid structure, consistency and content density.

2. Typography:
Text hierarchy, font sizing, readability, line spacing, emphasis and text density.

3. Colour Contrast:
Visible text contrast, button contrast and readability.
Do not claim measured contrast ratios unless actually measured.

4. Accessibility:
Visible accessibility barriers, small text, unclear labels, visual reliance on colour, confusing controls and missing visible indicators.
Do not claim keyboard, screen reader or HTML semantic testing was performed.

5. UX:
Main purpose clarity, navigation, call-to-action clarity, task flow, user friction, cognitive load, trust, feedback and usability.

IMPORTANT RULES:
- Analyze the actual screenshot.
- Mention specific visible elements, labels or positions.
- Do not invent elements or problems.
- Give 2 to 4 useful findings per category when justified.
- If a category has no defensible finding, return an empty array.
- Avoid repeating the same finding across categories.
- UX findings must focus on usability, not simply visual styling.
- Explain why each issue matters.
- Give practical, specific solutions.
- Severity must be High, Medium or Low.
- Do not pretend to test features that cannot be verified from a screenshot.
- Give an honest score from 0 to 100 based on the overall visible interface quality.

Return ONLY valid JSON using this structure:

{
  "score": 0,
  "summary": "Screenshot-specific summary",
  "categories": {
    "Layout": [],
    "Typography": [],
    "Colour Contrast": [],
    "Accessibility": [],
    "UX": []
  }
}

Each finding must follow this format:

{
  "issue": "Specific observed problem",
  "severity": "High|Medium|Low",
  "element": "Visible element",
  "fix": "Specific practical solution"
}
`;

    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        stream: false,
        format: "json",
        messages: [
          {
            role: "user",
            content: prompt,
            images: [base64],
          },
        ],
       options: {
  temperature: 0.3,
  num_ctx: 8192,
  num_predict: 1500,
},
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();

      throw new Error(`Ollama error: ${errorText}`);
    }

    const aiData = await response.json();
    const raw = aiData.message?.content;

    if (!raw) {
      throw new Error("Ollama returned an empty response.");
    }

    const result = JSON.parse(raw);

    if (
      !result.categories ||
      typeof result.categories !== "object"
    ) {
      throw new Error("Invalid analysis returned by local AI.");
    }

    // Ensure all five categories exist
    for (const cat of categories) {
      if (!Array.isArray(result.categories[cat])) {
        result.categories[cat] = [];
      }

      // Validate and clean findings
      result.categories[cat] = result.categories[cat].map((item) => ({
        issue: String(item.issue || "Observation unavailable."),
        severity: ["High", "Medium", "Low"].includes(item.severity)
          ? item.severity
          : "Low",
        element: String(item.element || "Interface"),
        fix: String(item.fix || "Review this element manually."),
      }));
    }

    // Validate score
    result.score = Math.max(
      0,
      Math.min(100, Math.round(Number(result.score) || 0))
    );

    result.summary =
      typeof result.summary === "string"
        ? result.summary
        : "Screenshot analysis completed.";

    res.json({
      ...result,
      mode: "local-ai",
    });

  } catch (err) {
    console.error("Analysis error:", err);

    res.status(500).json({
      error: err.message || "Analysis failed.",
    });
  }
});

// Handle upload and other errors
app.use((err, req, res, next) => {
  console.error("Server error:", err.message);

  res.status(400).json({
    error: err.message || "Something went wrong.",
  });
});

// Start server
const port = process.env.PORT || 5055;

app.listen(port, () => {
  console.log(`UIRevive backend listening on ${port}`);
});
