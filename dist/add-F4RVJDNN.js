#!/usr/bin/env node
import {
  banner
} from "./chunk-HRHXNEZH.js";

// src/commands/add.ts
import * as clack2 from "@clack/prompts";
import chalk2 from "chalk";
import ora from "ora";

// src/utils/token.ts
import Conf from "conf";
import open from "open";
import * as clack from "@clack/prompts";
import chalk from "chalk";
var config = new Conf({ projectName: "gde-contributions" });
var getToken = async () => {
  let token = config.get("AdvocuAccessToken");
  if (!token) {
    clack.intro(chalk.hex("#36BB09")("ONE TIME SETUP"));
    clack.log.info(
      "First time running this CLI. We need your Advocu access token to authenticate you."
    );
    clack.log.step(
      `Get your token from: ${chalk.cyan("https://app.advocu.com/settings/integrations/personal-api")}`
    );
    clack.log.step('Under "API Token", generate your token and copy it');
    const shouldOpen = await clack.confirm({
      message: "Open Advocu settings to get your token?"
    });
    if (clack.isCancel(shouldOpen)) {
      clack.cancel("Operation cancelled.");
      process.exit(0);
    }
    if (shouldOpen) {
      await open("https://app.advocu.com/settings/integrations/personal-api");
    }
    const tokenInput = await clack.password({
      message: `Enter your Advocu access token`
    });
    if (clack.isCancel(tokenInput)) {
      clack.cancel("Operation cancelled.");
      process.exit(0);
    }
    token = tokenInput;
    config.set("AdvocuAccessToken", token);
  }
  return token;
};

// src/utils/auth.ts
var auth = async () => {
  const token = await getToken();
  const baseUrl = "https://api.advocu.com/personal-api/v1/gde";
  return {
    request: async (endpoint, data) => {
      const url = `${baseUrl}/activity-drafts/${endpoint}`;
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(data)
      });
      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = `Advocu API error (${response.status})`;
        if (response.status === 401) {
          errorMessage = "Authentication failed. Your Advocu access token may be expired or invalid.";
        } else if (response.status === 400) {
          errorMessage = `API rejected the request: ${errorText}`;
        } else if (response.status === 429) {
          errorMessage = "Rate limit exceeded (30 requests/minute). Please wait and try again.";
        } else {
          errorMessage = `API error (${response.status}): ${errorText}`;
        }
        throw new Error(errorMessage);
      }
      return await response.json();
    }
  };
};

// src/utils/date.ts
var getISODate = () => {
  return (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
};

// src/types/tags.ts
var VALID_TAGS = [
  "AI",
  "AI - AI Studio",
  "AI - Agent Development Kit (ADK)",
  "AI - Agents",
  "AI - Colab",
  "AI - Gemini",
  "AI - Gemma",
  "AI - Generative AI",
  "AI - JAX",
  "AI - Kaggle",
  "AI - Keras",
  "AI - LLM",
  "AI - LiteRT",
  "AI - ML Engineering (MLOps)",
  "AI - MediaPipe",
  "AI - On-Device AI",
  "AI - Responsible AI",
  "AI - TPU",
  "AI - TensorFlow",
  "AI - Vertex AI",
  "AI Math Clubs",
  "AI Paper Reading Clubs",
  "AR/VR",
  "Android",
  "Android - ARCore",
  "Android - Android Auto",
  "Android - Android Dev Tools",
  "Android - Android Studio",
  "Android - Android TV",
  "Android - App Architecture & Arch Components",
  "Android - App Indexing",
  "Android - App Performance",
  "Android - App Quality",
  "Android - Camera",
  "Android - Composer",
  "Android - Form Factors",
  "Android - Gemini Nano",
  "Android - Jetpack",
  "Android - Jetpack Compose",
  "Android - Kotlin",
  "Android - Material Design",
  "Android - Media",
  "Android - Modern Android Development",
  "Android - Modern UI",
  "Android - NDK",
  "Android - Passkeys",
  "Android - Performance",
  "Android - Vulkan",
  "Android - Wear OS",
  "Android - Widgets",
  "Android - XR",
  "Angular",
  "Build with AI",
  "Cloud - AI Tools",
  "Cloud - API Gateways",
  "Cloud - App Development",
  "Cloud - Compute, Networking, Storage",
  "Cloud - Data",
  "Cloud - Operations & Management",
  "Cloud - Security",
  "Cloud - Serverless & Containers",
  "Cloud Study Jam",
  "Dart",
  "DevFest",
  "Diversity & Inclusion",
  "Earth Engine",
  "Firebase",
  "Firebase - A/B Testing",
  "Firebase - AI Monitoring",
  "Firebase - Analytics",
  "Firebase - App Hosting",
  "Firebase - Authentication",
  "Firebase - Cloud Messaging",
  "Firebase - Data Connect",
  "Firebase - Firebase Studio",
  "Firebase - Firestore",
  "Firebase - Genkit",
  "Firebase - Performance",
  "Firebase - Realtime Database",
  "Firebase - Remote Config",
  "Firebase - Test Lab",
  "Firebase - Vertex AI in Firebase",
  "Flutter",
  "Golang",
  "Google Cloud",
  "Google I/O Extended",
  "Google Maps Platform",
  "Google Workspace",
  "International Women's Day",
  "ML Study Jams",
  "Open Source",
  "Payments",
  "Payments - Google Pay",
  "Payments - Google Wallet",
  "Road to Google Developers Certification",
  "UX / UI Design",
  "Web",
  "Web - AI for Web Developers",
  "Web - Browser Extensions",
  "Web - CSS & UI",
  "Web - DevTools & Browser Automation",
  "Web - Fugu/PWA APIs",
  "Web - Identity",
  "Web - Performance",
  "Workspace - Add Ons",
  "Workspace - AppSheet",
  "Workspace - Google Apps Script",
  "Workspace - Google Workspace (REST) APIs"
];

// src/types/countries.ts
var COUNTRIES = [
  "Afghanistan",
  "Albania",
  "Algeria",
  "Andorra",
  "Angola",
  "Antigua and Barbuda",
  "Argentina",
  "Armenia",
  "Australia",
  "Austria",
  "Azerbaijan",
  "Bahamas",
  "Bahrain",
  "Bangladesh",
  "Barbados",
  "Belarus",
  "Belgium",
  "Belize",
  "Benin",
  "Bhutan",
  "Bolivia",
  "Bosnia and Herzegovina",
  "Botswana",
  "Brazil",
  "Brunei",
  "Bulgaria",
  "Burkina Faso",
  "Burundi",
  "Cabo Verde",
  "Cambodia",
  "Cameroon",
  "Canada",
  "Central African Republic",
  "Chad",
  "Chile",
  "China",
  "Colombia",
  "Comoros",
  "Congo",
  "Costa Rica",
  "Croatia",
  "Cuba",
  "Cyprus",
  "Czech Republic",
  "Denmark",
  "Djibouti",
  "Dominica",
  "Dominican Republic",
  "East Timor",
  "Ecuador",
  "Egypt",
  "El Salvador",
  "Equatorial Guinea",
  "Eritrea",
  "Estonia",
  "Eswatini",
  "Ethiopia",
  "Fiji",
  "Finland",
  "France",
  "Gabon",
  "Gambia",
  "Georgia",
  "Germany",
  "Ghana",
  "Greece",
  "Grenada",
  "Guatemala",
  "Guinea",
  "Guinea-Bissau",
  "Guyana",
  "Haiti",
  "Honduras",
  "Hungary",
  "Iceland",
  "India",
  "Indonesia",
  "Iran",
  "Iraq",
  "Ireland",
  "Israel",
  "Italy",
  "Ivory Coast",
  "Jamaica",
  "Japan",
  "Jordan",
  "Kazakhstan",
  "Kenya",
  "Kiribati",
  "Kosovo",
  "Kuwait",
  "Kyrgyzstan",
  "Laos",
  "Latvia",
  "Lebanon",
  "Lesotho",
  "Liberia",
  "Libya",
  "Liechtenstein",
  "Lithuania",
  "Luxembourg",
  "Madagascar",
  "Malawi",
  "Malaysia",
  "Maldives",
  "Mali",
  "Malta",
  "Marshall Islands",
  "Mauritania",
  "Mauritius",
  "Mexico",
  "Micronesia",
  "Moldova",
  "Monaco",
  "Mongolia",
  "Montenegro",
  "Morocco",
  "Mozambique",
  "Myanmar",
  "Namibia",
  "Nauru",
  "Nepal",
  "Netherlands",
  "New Zealand",
  "Nicaragua",
  "Niger",
  "Nigeria",
  "North Korea",
  "North Macedonia",
  "Norway",
  "Oman",
  "Pakistan",
  "Palau",
  "Palestine",
  "Panama",
  "Papua New Guinea",
  "Paraguay",
  "Peru",
  "Philippines",
  "Poland",
  "Portugal",
  "Qatar",
  "Romania",
  "Russia",
  "Rwanda",
  "Saint Kitts and Nevis",
  "Saint Lucia",
  "Saint Vincent and the Grenadines",
  "Samoa",
  "San Marino",
  "Sao Tome and Principe",
  "Saudi Arabia",
  "Senegal",
  "Serbia",
  "Seychelles",
  "Sierra Leone",
  "Singapore",
  "Slovakia",
  "Slovenia",
  "Solomon Islands",
  "Somalia",
  "South Africa",
  "South Korea",
  "South Sudan",
  "Spain",
  "Sri Lanka",
  "Sudan",
  "Suriname",
  "Sweden",
  "Switzerland",
  "Syria",
  "Taiwan",
  "Tajikistan",
  "Tanzania",
  "Thailand",
  "Togo",
  "Tonga",
  "Trinidad and Tobago",
  "Tunisia",
  "Turkey",
  "Turkmenistan",
  "Tuvalu",
  "Uganda",
  "Ukraine",
  "United Arab Emirates",
  "United Kingdom",
  "United States",
  "Uruguay",
  "Uzbekistan",
  "Vanuatu",
  "Vatican City",
  "Venezuela",
  "Vietnam",
  "Yemen",
  "Zambia",
  "Zimbabwe"
];

// src/commands/add.ts
var ACTIVITY_TYPES = [
  { value: "content-creation", label: "Content Creation (Articles, Videos, Podcasts)" },
  { value: "public-speaking", label: "Public Speaking (Talks, Presentations)" },
  { value: "workshop", label: "Workshop (Training Sessions)" },
  { value: "mentoring", label: "Mentoring" },
  { value: "product-feedback-given", label: "Product Feedback" },
  { value: "interaction-with-googlers", label: "Interaction with Googlers" },
  { value: "stories", label: "Stories (Success Stories, Case Studies)" }
];
var CONTENT_TYPES = [
  "Articles",
  "Books",
  "Console Projects",
  "Demos",
  "Newsletters",
  "Podcasts",
  "Reusable GCP presentations",
  "Videos"
];
var EVENT_FORMATS = ["Virtual", "In-Person", "Hybrid"];
var PRODUCT_FEEDBACK_TYPES = ["Bug Report", "Feature Request"];
var INTERACTION_FORMATS = [
  "Virtual",
  "In-Person",
  "Hybrid",
  "Email",
  "Phone",
  "Chat",
  "Video Call",
  "Other"
];
var INTERACTION_TYPES = [
  "Feedback",
  "Collaboration",
  "Consultation",
  "Mentoring",
  "Review",
  "Other"
];
var SIGNIFICANCE_TYPES = [
  "Community Impact",
  "Technical Achievement",
  "Innovation",
  "Leadership",
  "Collaboration",
  "Other"
];
var add = async (options) => {
  const isInteractive = options.interactive !== false;
  if (isInteractive) {
    banner();
    clack2.intro(chalk2.hex("#4285F4")("ADD GDE CONTRIBUTION"));
    clack2.log.info("Submit your Google Developer Expert activity to Advocu.");
  }
  let type = options.type;
  if (isInteractive && !type) {
    const typeInput = await clack2.select({
      message: "Select activity type",
      options: ACTIVITY_TYPES
    });
    if (clack2.isCancel(typeInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    type = typeInput;
  }
  if (!type) {
    console.error(chalk2.red("Error: Activity type is required"));
    process.exit(1);
  }
  const client = await auth();
  let activityData;
  switch (type) {
    case "content-creation":
      activityData = await collectContentCreationData(options, isInteractive);
      break;
    case "public-speaking":
      activityData = await collectPublicSpeakingData(options, isInteractive);
      break;
    case "workshop":
      activityData = await collectWorkshopData(options, isInteractive);
      break;
    case "mentoring":
      activityData = await collectMentoringData(options, isInteractive);
      break;
    case "product-feedback-given":
      activityData = await collectProductFeedbackData(options, isInteractive);
      break;
    case "interaction-with-googlers":
      activityData = await collectGooglerInteractionData(options, isInteractive);
      break;
    case "stories":
      activityData = await collectStoryData(options, isInteractive);
      break;
    default:
      console.error(chalk2.red("Error: Invalid activity type"));
      process.exit(1);
  }
  if (isInteractive) {
    const shouldSubmit = await clack2.confirm({
      message: "Submit this contribution?"
    });
    if (clack2.isCancel(shouldSubmit) || !shouldSubmit) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
  }
  const spinner = ora("Submitting contribution...").start();
  try {
    const result = await client.request(type, activityData);
    spinner.succeed("Contribution submitted!");
    if (isInteractive) {
      clack2.log.step(
        `Go to ${chalk2.cyan("https://app.advocu.com/activities")} to submit your draft`
      );
      clack2.log.step('Click "Add New Activity" \u2192 "Activity from Drafts" \u2192 Submit');
      clack2.outro(chalk2.green("\u2713 Draft created successfully!"));
    } else {
      console.log(chalk2.green("\u2713 Draft created successfully!"));
      console.log(
        `Go to https://app.advocu.com/activities and click "Add New Activity" \u2192 "Activity from Drafts" \u2192 Submit`
      );
    }
  } catch (error) {
    spinner.fail("Failed to submit contribution");
    console.error(chalk2.red(error instanceof Error ? error.message : String(error)));
    process.exit(1);
  }
};
async function collectContentCreationData(options, isInteractive) {
  let title = options.title;
  let description = options.description;
  let date = options.date || getISODate();
  let url = options.url;
  let contentType = options.contentType;
  let readers = options.readers;
  let tags = options.tags;
  let additionalInfo = options.additionalInfo;
  let isPrivate = options.private;
  if (isInteractive) {
    const titleInput = await clack2.text({
      message: "What was the title?",
      validate: (value) => {
        if (!value || value.length < 3) return "Title must be at least 3 characters";
        if (value.length > 200) return "Title must be less than 200 characters";
      }
    });
    if (clack2.isCancel(titleInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    title = titleInput;
    const descriptionInput = await clack2.text({
      message: "What was it about?",
      validate: (value) => {
        if (!value) return "Description is required";
        if (value.length > 2e3) return "Description must be less than 2000 characters";
      }
    });
    if (clack2.isCancel(descriptionInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    description = descriptionInput;
    const dateInput = await clack2.text({
      message: "Date published (YYYY-MM-DD)",
      initialValue: date,
      validate: (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return "Date must be in YYYY-MM-DD format";
        }
      }
    });
    if (clack2.isCancel(dateInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    date = dateInput;
    const contentTypeInput = await clack2.select({
      message: "Content type",
      options: CONTENT_TYPES.map((t) => ({ value: t, label: t }))
    });
    if (clack2.isCancel(contentTypeInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    contentType = contentTypeInput;
    const urlInput = await clack2.text({
      message: "Link to content",
      validate: (value) => {
        if (!value) return "URL is required";
        if (!value.startsWith("http")) return "URL must start with http:// or https://";
        if (value.length > 500) return "URL must be less than 500 characters";
      }
    });
    if (clack2.isCancel(urlInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    url = urlInput;
    const readersInput = await clack2.text({
      message: "How many people read your content?",
      validate: (value) => {
        const num = Number(value);
        if (isNaN(num) || num < 1) return "Must be a number greater than 0";
      }
    });
    if (clack2.isCancel(readersInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    readers = Number(readersInput);
    const shouldAddTags = await clack2.confirm({
      message: "Add tags? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(shouldAddTags) && shouldAddTags) {
      const selectedTags = [];
      let addingTags = true;
      while (addingTags) {
        const tagInput = await clack2.select({
          message: `Select a tag (${selectedTags.length} selected)`,
          options: [
            { value: "__done__", label: "\u2713 Done selecting tags" },
            ...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
              value: t,
              label: t
            }))
          ]
        });
        if (clack2.isCancel(tagInput) || tagInput === "__done__") {
          addingTags = false;
        } else {
          selectedTags.push(tagInput);
        }
      }
      if (selectedTags.length > 0) {
        tags = selectedTags;
      }
    }
    const additionalInfoInput = await clack2.text({
      message: "Additional information (optional)",
      validate: (value) => {
        if (value && value.length > 2e3)
          return "Additional information must be less than 2000 characters";
      }
    });
    if (!clack2.isCancel(additionalInfoInput) && additionalInfoInput) {
      additionalInfo = additionalInfoInput;
    }
    const privateInput = await clack2.confirm({
      message: "Do you want to make this activity private? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(privateInput)) {
      isPrivate = privateInput;
    }
  }
  if (!title || !description || !contentType || !url || !readers) {
    console.error(
      chalk2.red("Error: title, description, contentType, url, and readers are required")
    );
    process.exit(1);
  }
  const data = {
    title,
    description,
    activityDate: date,
    contentType,
    activityUrl: url,
    metrics: {
      readers
    }
  };
  if (tags && tags.length > 0) data.tags = tags;
  if (additionalInfo) data.additionalInfo = additionalInfo;
  if (isPrivate !== void 0) data.private = isPrivate;
  return data;
}
async function collectPublicSpeakingData(options, isInteractive) {
  let title = options.title;
  let description = options.description;
  let date = options.date || getISODate();
  let url = options.url;
  let eventFormat = options.eventFormat;
  let attendees = options.attendees;
  let country = options.country;
  let inPersonAttendees = options.inPersonAttendees;
  let tags = options.tags;
  let additionalInfo = options.additionalInfo;
  let isPrivate = options.private;
  if (isInteractive) {
    const titleInput = await clack2.text({
      message: "What was the title of your talk?",
      validate: (value) => {
        if (!value || value.length < 3) return "Title must be at least 3 characters";
        if (value.length > 200) return "Title must be less than 200 characters";
      }
    });
    if (clack2.isCancel(titleInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    title = titleInput;
    const descriptionInput = await clack2.text({
      message: "What was it about?",
      validate: (value) => {
        if (!value) return "Description is required";
        if (value.length > 2e3) return "Description must be less than 2000 characters";
      }
    });
    if (clack2.isCancel(descriptionInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    description = descriptionInput;
    const dateInput = await clack2.text({
      message: "Date of your talk (YYYY-MM-DD)",
      initialValue: date,
      validate: (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return "Date must be in YYYY-MM-DD format";
        }
      }
    });
    if (clack2.isCancel(dateInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    date = dateInput;
    const eventFormatInput = await clack2.select({
      message: "Select event format",
      options: EVENT_FORMATS.map((f) => ({ value: f, label: f }))
    });
    if (clack2.isCancel(eventFormatInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    eventFormat = eventFormatInput;
    const attendeesInput = await clack2.text({
      message: "How many people attended your session in total?",
      validate: (value) => {
        const num = Number(value);
        if (isNaN(num) || num < 1) return "Must be a number greater than 0";
      }
    });
    if (clack2.isCancel(attendeesInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    attendees = Number(attendeesInput);
    if (eventFormat === "In-Person" || eventFormat === "Hybrid") {
      const countryInput = await clack2.select({
        message: "Select country",
        options: COUNTRIES.map((c) => ({ value: c, label: c }))
      });
      if (clack2.isCancel(countryInput)) {
        clack2.cancel("Operation cancelled.");
        process.exit(0);
      }
      country = countryInput;
      const inPersonInput = await clack2.text({
        message: "In-person attendees (optional)",
        validate: (value) => {
          if (!value) return;
          const num = Number(value);
          if (isNaN(num) || num < 0) return "Must be a number greater than or equal to 0";
        }
      });
      if (!clack2.isCancel(inPersonInput) && inPersonInput) {
        inPersonAttendees = Number(inPersonInput);
      }
    }
    const urlInput = await clack2.text({
      message: "Event link or relevant URL",
      validate: (value) => {
        if (!value) return "URL is required";
        if (!value.startsWith("http")) return "URL must start with http:// or https://";
        if (value.length > 500) return "URL must be less than 500 characters";
      }
    });
    if (clack2.isCancel(urlInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    url = urlInput;
    const shouldAddTags = await clack2.confirm({
      message: "Add tags? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(shouldAddTags) && shouldAddTags) {
      const selectedTags = [];
      let addingTags = true;
      while (addingTags) {
        const tagInput = await clack2.select({
          message: `Select a tag (${selectedTags.length} selected)`,
          options: [
            { value: "__done__", label: "\u2713 Done selecting tags" },
            ...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
              value: t,
              label: t
            }))
          ]
        });
        if (clack2.isCancel(tagInput) || tagInput === "__done__") {
          addingTags = false;
        } else {
          selectedTags.push(tagInput);
        }
      }
      if (selectedTags.length > 0) {
        tags = selectedTags;
      }
    }
    const additionalInfoInput = await clack2.text({
      message: "Additional information (optional)",
      validate: (value) => {
        if (value && value.length > 2e3)
          return "Additional information must be less than 2000 characters";
      }
    });
    if (!clack2.isCancel(additionalInfoInput) && additionalInfoInput) {
      additionalInfo = additionalInfoInput;
    }
    const privateInput = await clack2.confirm({
      message: "Do you want to make this activity private? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(privateInput)) {
      isPrivate = privateInput;
    }
  }
  if (!title || !description || !eventFormat || !attendees || !url) {
    console.error(
      chalk2.red("Error: title, description, eventFormat, attendees, and url are required")
    );
    process.exit(1);
  }
  const data = {
    title,
    description,
    activityDate: date,
    eventFormat,
    activityUrl: url,
    metrics: {
      attendees
    }
  };
  if (country) data.country = country;
  if (inPersonAttendees !== void 0) data.inPersonAttendees = inPersonAttendees;
  if (tags && tags.length > 0) data.tags = tags;
  if (additionalInfo) data.additionalInfo = additionalInfo;
  if (isPrivate !== void 0) data.private = isPrivate;
  return data;
}
async function collectWorkshopData(options, isInteractive) {
  let title = options.title;
  let description = options.description;
  let date = options.date || getISODate();
  let url = options.url;
  let eventFormat = options.eventFormat;
  let attendees = options.attendees;
  let country = options.country;
  let inPersonAttendees = options.inPersonAttendees;
  let tags = options.tags;
  let additionalInfo = options.additionalInfo;
  let isPrivate = options.private;
  if (isInteractive) {
    const titleInput = await clack2.text({
      message: "What was the name of your workshop session?",
      validate: (value) => {
        if (!value || value.length < 3) return "Title must be at least 3 characters";
        if (value.length > 200) return "Title must be less than 200 characters";
      }
    });
    if (clack2.isCancel(titleInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    title = titleInput;
    const descriptionInput = await clack2.text({
      message: "What was it about?",
      validate: (value) => {
        if (!value) return "Description is required";
        if (value.length > 2e3) return "Description must be less than 2000 characters";
      }
    });
    if (clack2.isCancel(descriptionInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    description = descriptionInput;
    const dateInput = await clack2.text({
      message: "Date of your workshop (YYYY-MM-DD)",
      initialValue: date,
      validate: (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return "Date must be in YYYY-MM-DD format";
        }
      }
    });
    if (clack2.isCancel(dateInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    date = dateInput;
    const eventFormatInput = await clack2.select({
      message: "Select event format",
      options: EVENT_FORMATS.map((f) => ({ value: f, label: f }))
    });
    if (clack2.isCancel(eventFormatInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    eventFormat = eventFormatInput;
    const attendeesInput = await clack2.text({
      message: "How many people have been trained?",
      validate: (value) => {
        const num = Number(value);
        if (isNaN(num) || num < 1) return "Must be a number greater than 0";
      }
    });
    if (clack2.isCancel(attendeesInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    attendees = Number(attendeesInput);
    if (eventFormat === "In-Person" || eventFormat === "Hybrid") {
      const countryInput = await clack2.select({
        message: "Select country",
        options: COUNTRIES.map((c) => ({ value: c, label: c }))
      });
      if (clack2.isCancel(countryInput)) {
        clack2.cancel("Operation cancelled.");
        process.exit(0);
      }
      country = countryInput;
      const inPersonInput = await clack2.text({
        message: "In-person attendees (optional)",
        validate: (value) => {
          if (!value) return;
          const num = Number(value);
          if (isNaN(num) || num < 0) return "Must be a number greater than or equal to 0";
        }
      });
      if (!clack2.isCancel(inPersonInput) && inPersonInput) {
        inPersonAttendees = Number(inPersonInput);
      }
    }
    const urlInput = await clack2.text({
      message: "Workshop/event link",
      validate: (value) => {
        if (!value) return "URL is required";
        if (!value.startsWith("http")) return "URL must start with http:// or https://";
        if (value.length > 500) return "URL must be less than 500 characters";
      }
    });
    if (clack2.isCancel(urlInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    url = urlInput;
    const shouldAddTags = await clack2.confirm({
      message: "Add tags? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(shouldAddTags) && shouldAddTags) {
      const selectedTags = [];
      let addingTags = true;
      while (addingTags) {
        const tagInput = await clack2.select({
          message: `Select a tag (${selectedTags.length} selected)`,
          options: [
            { value: "__done__", label: "\u2713 Done selecting tags" },
            ...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
              value: t,
              label: t
            }))
          ]
        });
        if (clack2.isCancel(tagInput) || tagInput === "__done__") {
          addingTags = false;
        } else {
          selectedTags.push(tagInput);
        }
      }
      if (selectedTags.length > 0) {
        tags = selectedTags;
      }
    }
    const additionalInfoInput = await clack2.text({
      message: "Additional information (optional)",
      validate: (value) => {
        if (value && value.length > 2e3)
          return "Additional information must be less than 2000 characters";
      }
    });
    if (!clack2.isCancel(additionalInfoInput) && additionalInfoInput) {
      additionalInfo = additionalInfoInput;
    }
    const privateInput = await clack2.confirm({
      message: "Do you want to make this activity private? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(privateInput)) {
      isPrivate = privateInput;
    }
  }
  if (!title || !description || !eventFormat || !attendees || !url) {
    console.error(
      chalk2.red("Error: title, description, eventFormat, attendees, and url are required")
    );
    process.exit(1);
  }
  const data = {
    title,
    description,
    activityDate: date,
    eventFormat,
    activityUrl: url,
    metrics: {
      attendees
    }
  };
  if (country) data.country = country;
  if (inPersonAttendees !== void 0) data.inPersonAttendees = inPersonAttendees;
  if (tags && tags.length > 0) data.tags = tags;
  if (additionalInfo) data.additionalInfo = additionalInfo;
  if (isPrivate !== void 0) data.private = isPrivate;
  return data;
}
async function collectMentoringData(options, isInteractive) {
  let title = options.title;
  let description = options.description;
  let date = options.date || getISODate();
  let url = options.url;
  let eventFormat = options.eventFormat;
  let attendees = options.attendees;
  let country = options.country;
  let inPersonAttendees = options.inPersonAttendees;
  let tags = options.tags;
  let additionalInfo = options.additionalInfo;
  let isPrivate = options.private;
  if (isInteractive) {
    const titleInput = await clack2.text({
      message: "What was the name of your mentoring session?",
      validate: (value) => {
        if (!value || value.length < 3) return "Title must be at least 3 characters";
        if (value.length > 200) return "Title must be less than 200 characters";
      }
    });
    if (clack2.isCancel(titleInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    title = titleInput;
    const descriptionInput = await clack2.text({
      message: "What was it about?",
      validate: (value) => {
        if (!value) return "Description is required";
        if (value.length > 2e3) return "Description must be less than 2000 characters";
      }
    });
    if (clack2.isCancel(descriptionInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    description = descriptionInput;
    const dateInput = await clack2.text({
      message: "Date of your mentoring session (YYYY-MM-DD)",
      initialValue: date,
      validate: (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return "Date must be in YYYY-MM-DD format";
        }
      }
    });
    if (clack2.isCancel(dateInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    date = dateInput;
    const eventFormatInput = await clack2.select({
      message: "Select event format",
      options: EVENT_FORMATS.map((f) => ({ value: f, label: f }))
    });
    if (clack2.isCancel(eventFormatInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    eventFormat = eventFormatInput;
    const attendeesInput = await clack2.text({
      message: "How many people have been mentored in total?",
      validate: (value) => {
        const num = Number(value);
        if (isNaN(num) || num < 1) return "Must be a number greater than 0";
      }
    });
    if (clack2.isCancel(attendeesInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    attendees = Number(attendeesInput);
    if (eventFormat === "In-Person" || eventFormat === "Hybrid") {
      const countryInput = await clack2.select({
        message: "Select country",
        options: COUNTRIES.map((c) => ({ value: c, label: c }))
      });
      if (clack2.isCancel(countryInput)) {
        clack2.cancel("Operation cancelled.");
        process.exit(0);
      }
      country = countryInput;
      const inPersonInput = await clack2.text({
        message: "In-person attendees (optional)",
        validate: (value) => {
          if (!value) return;
          const num = Number(value);
          if (isNaN(num) || num < 0) return "Must be a number greater than or equal to 0";
        }
      });
      if (!clack2.isCancel(inPersonInput) && inPersonInput) {
        inPersonAttendees = Number(inPersonInput);
      }
    }
    const urlInput = await clack2.text({
      message: "Event or relevant link",
      validate: (value) => {
        if (!value) return "URL is required";
        if (!value.startsWith("http")) return "URL must start with http:// or https://";
        if (value.length > 500) return "URL must be less than 500 characters";
      }
    });
    if (clack2.isCancel(urlInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    url = urlInput;
    const shouldAddTags = await clack2.confirm({
      message: "Add tags? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(shouldAddTags) && shouldAddTags) {
      const selectedTags = [];
      let addingTags = true;
      while (addingTags) {
        const tagInput = await clack2.select({
          message: `Select a tag (${selectedTags.length} selected)`,
          options: [
            { value: "__done__", label: "\u2713 Done selecting tags" },
            ...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
              value: t,
              label: t
            }))
          ]
        });
        if (clack2.isCancel(tagInput) || tagInput === "__done__") {
          addingTags = false;
        } else {
          selectedTags.push(tagInput);
        }
      }
      if (selectedTags.length > 0) {
        tags = selectedTags;
      }
    }
    const additionalInfoInput = await clack2.text({
      message: "Additional information (optional)",
      validate: (value) => {
        if (value && value.length > 2e3)
          return "Additional information must be less than 2000 characters";
      }
    });
    if (!clack2.isCancel(additionalInfoInput) && additionalInfoInput) {
      additionalInfo = additionalInfoInput;
    }
    const privateInput = await clack2.confirm({
      message: "Do you want to make this activity private? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(privateInput)) {
      isPrivate = privateInput;
    }
  }
  if (!title || !description || !eventFormat || !attendees || !url) {
    console.error(
      chalk2.red("Error: title, description, eventFormat, attendees, and url are required")
    );
    process.exit(1);
  }
  const data = {
    title,
    description,
    activityDate: date,
    eventFormat,
    activityUrl: url,
    metrics: {
      attendees
    }
  };
  if (country) data.country = country;
  if (inPersonAttendees !== void 0) data.inPersonAttendees = inPersonAttendees;
  if (tags && tags.length > 0) data.tags = tags;
  if (additionalInfo) data.additionalInfo = additionalInfo;
  if (isPrivate !== void 0) data.private = isPrivate;
  return data;
}
async function collectProductFeedbackData(options, isInteractive) {
  let title = options.title;
  let description = options.description;
  let date = options.date || getISODate();
  let contentType = options.contentType;
  let productDescription = options.productDescription;
  let timeSpent = options.timeSpent;
  let tags = options.tags;
  let additionalInfo = options.additionalInfo;
  let isPrivate = options.private;
  if (isInteractive) {
    const titleInput = await clack2.text({
      message: "Title",
      validate: (value) => {
        if (!value || value.length < 3) return "Title must be at least 3 characters";
        if (value.length > 200) return "Title must be less than 200 characters";
      }
    });
    if (clack2.isCancel(titleInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    title = titleInput;
    const descriptionInput = await clack2.text({
      message: "Description",
      validate: (value) => {
        if (!value) return "Description is required";
        if (value.length > 2e3) return "Description must be less than 2000 characters";
      }
    });
    if (clack2.isCancel(descriptionInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    description = descriptionInput;
    const dateInput = await clack2.text({
      message: "Participation Date (YYYY-MM-DD)",
      initialValue: date,
      validate: (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return "Date must be in YYYY-MM-DD format";
        }
      }
    });
    if (clack2.isCancel(dateInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    date = dateInput;
    const contentTypeInput = await clack2.select({
      message: "Content type",
      options: PRODUCT_FEEDBACK_TYPES.map((t) => ({ value: t, label: t }))
    });
    if (clack2.isCancel(contentTypeInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    contentType = contentTypeInput;
    const productDescInput = await clack2.text({
      message: "What product was it about?",
      validate: (value) => {
        if (!value) return "Product description is required";
        if (value.length > 500) return "Product description must be less than 500 characters";
      }
    });
    if (clack2.isCancel(productDescInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    productDescription = productDescInput;
    const timeSpentInput = await clack2.text({
      message: "Time spent (in minutes)",
      validate: (value) => {
        const num = Number(value);
        if (isNaN(num) || num < 1) return "Must be a number greater than 0";
      }
    });
    if (clack2.isCancel(timeSpentInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    timeSpent = Number(timeSpentInput);
    const shouldAddTags = await clack2.confirm({
      message: "Add tags? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(shouldAddTags) && shouldAddTags) {
      const selectedTags = [];
      let addingTags = true;
      while (addingTags) {
        const tagInput = await clack2.select({
          message: `Select a tag (${selectedTags.length} selected)`,
          options: [
            { value: "__done__", label: "\u2713 Done selecting tags" },
            ...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
              value: t,
              label: t
            }))
          ]
        });
        if (clack2.isCancel(tagInput) || tagInput === "__done__") {
          addingTags = false;
        } else {
          selectedTags.push(tagInput);
        }
      }
      if (selectedTags.length > 0) {
        tags = selectedTags;
      }
    }
    const additionalInfoInput = await clack2.text({
      message: "Additional information (optional)",
      validate: (value) => {
        if (value && value.length > 2e3)
          return "Additional information must be less than 2000 characters";
      }
    });
    if (!clack2.isCancel(additionalInfoInput) && additionalInfoInput) {
      additionalInfo = additionalInfoInput;
    }
    const privateInput = await clack2.confirm({
      message: "Do you want to make this activity private? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(privateInput)) {
      isPrivate = privateInput;
    }
  }
  if (!title || !description || !contentType || !productDescription || !timeSpent) {
    console.error(
      chalk2.red(
        "Error: title, description, contentType, productDescription, and timeSpent are required"
      )
    );
    process.exit(1);
  }
  const data = {
    title,
    description,
    activityDate: date,
    contentType,
    productDescription,
    metrics: {
      timeSpent
    }
  };
  if (tags && tags.length > 0) data.tags = tags;
  if (additionalInfo) data.additionalInfo = additionalInfo;
  if (isPrivate !== void 0) data.private = isPrivate;
  return data;
}
async function collectGooglerInteractionData(options, isInteractive) {
  let title = options.title;
  let description = options.description;
  let date = options.date || getISODate();
  let format = options.format;
  let interactionType = options.interactionType;
  let timeSpent = options.timeSpent;
  let tags = options.tags;
  let additionalInfo = options.additionalInfo;
  let additionalLinks = options.additionalLinks;
  let isPrivate = options.private;
  if (isInteractive) {
    const titleInput = await clack2.text({
      message: "Title",
      validate: (value) => {
        if (!value || value.length < 3) return "Title must be at least 3 characters";
        if (value.length > 200) return "Title must be less than 200 characters";
      }
    });
    if (clack2.isCancel(titleInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    title = titleInput;
    const descriptionInput = await clack2.text({
      message: "Description",
      validate: (value) => {
        if (!value) return "Description is required";
        if (value.length > 2e3) return "Description must be less than 2000 characters";
      }
    });
    if (clack2.isCancel(descriptionInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    description = descriptionInput;
    const dateInput = await clack2.text({
      message: "Interaction Date (YYYY-MM-DD)",
      initialValue: date,
      validate: (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return "Date must be in YYYY-MM-DD format";
        }
      }
    });
    if (clack2.isCancel(dateInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    date = dateInput;
    const formatInput = await clack2.select({
      message: "Format",
      options: INTERACTION_FORMATS.map((f) => ({ value: f, label: f }))
    });
    if (clack2.isCancel(formatInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    format = formatInput;
    const interactionTypeInput = await clack2.select({
      message: "Interaction Type",
      options: INTERACTION_TYPES.map((t) => ({ value: t, label: t }))
    });
    if (clack2.isCancel(interactionTypeInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    interactionType = interactionTypeInput;
    const timeSpentInput = await clack2.text({
      message: "Time spent (in minutes)",
      validate: (value) => {
        const num = Number(value);
        if (isNaN(num) || num < 1) return "Must be a number greater than 0";
      }
    });
    if (clack2.isCancel(timeSpentInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    timeSpent = Number(timeSpentInput);
    const shouldAddTags = await clack2.confirm({
      message: "Add tags? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(shouldAddTags) && shouldAddTags) {
      const selectedTags = [];
      let addingTags = true;
      while (addingTags) {
        const tagInput = await clack2.select({
          message: `Select a tag (${selectedTags.length} selected)`,
          options: [
            { value: "__done__", label: "\u2713 Done selecting tags" },
            ...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
              value: t,
              label: t
            }))
          ]
        });
        if (clack2.isCancel(tagInput) || tagInput === "__done__") {
          addingTags = false;
        } else {
          selectedTags.push(tagInput);
        }
      }
      if (selectedTags.length > 0) {
        tags = selectedTags;
      }
    }
    const additionalInfoInput = await clack2.text({
      message: "Additional information (optional)",
      validate: (value) => {
        if (value && value.length > 2e3)
          return "Additional information must be less than 2000 characters";
      }
    });
    if (!clack2.isCancel(additionalInfoInput) && additionalInfoInput) {
      additionalInfo = additionalInfoInput;
    }
    const additionalLinksInput = await clack2.text({
      message: "Additional links (optional)",
      validate: (value) => {
        if (value && value.length > 2e3)
          return "Additional links must be less than 2000 characters";
      }
    });
    if (!clack2.isCancel(additionalLinksInput) && additionalLinksInput) {
      additionalLinks = additionalLinksInput;
    }
    const privateInput = await clack2.confirm({
      message: "Do you want to make this activity private? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(privateInput)) {
      isPrivate = privateInput;
    }
  }
  if (!title || !description || !format || !interactionType || !timeSpent) {
    console.error(
      chalk2.red("Error: title, description, format, interactionType, and timeSpent are required")
    );
    process.exit(1);
  }
  const data = {
    title,
    description,
    activityDate: date,
    format,
    interactionType,
    metrics: {
      timeSpent
    }
  };
  if (tags && tags.length > 0) data.tags = tags;
  if (additionalInfo) data.additionalInfo = additionalInfo;
  if (additionalLinks) data.additionalLinks = additionalLinks;
  if (isPrivate !== void 0) data.private = isPrivate;
  return data;
}
async function collectStoryData(options, isInteractive) {
  let title = options.title;
  let description = options.description;
  let date = options.date || getISODate();
  let url = options.url;
  let whyIsSignificant = options.whyIsSignificant;
  let significanceType = options.significanceType;
  let impact = options.impact;
  let tags = options.tags;
  let additionalInfo = options.additionalInfo;
  let isPrivate = options.private;
  if (isInteractive) {
    const titleInput = await clack2.text({
      message: "Title of the story",
      validate: (value) => {
        if (!value || value.length < 3) return "Title must be at least 3 characters";
        if (value.length > 200) return "Title must be less than 200 characters";
      }
    });
    if (clack2.isCancel(titleInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    title = titleInput;
    const descriptionInput = await clack2.text({
      message: "Description",
      validate: (value) => {
        if (!value) return "Description is required";
        if (value.length > 2e3) return "Description must be less than 2000 characters";
      }
    });
    if (clack2.isCancel(descriptionInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    description = descriptionInput;
    const dateInput = await clack2.text({
      message: "Activity Date (YYYY-MM-DD)",
      initialValue: date,
      validate: (value) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
          return "Date must be in YYYY-MM-DD format";
        }
      }
    });
    if (clack2.isCancel(dateInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    date = dateInput;
    const whySignificantInput = await clack2.text({
      message: "Why is it significant?",
      validate: (value) => {
        if (!value) return "Significance description is required";
        if (value.length > 2e3) return "Significance must be less than 2000 characters";
      }
    });
    if (clack2.isCancel(whySignificantInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    whyIsSignificant = whySignificantInput;
    const significanceTypeInput = await clack2.select({
      message: "Significance type",
      options: SIGNIFICANCE_TYPES.map((t) => ({ value: t, label: t }))
    });
    if (clack2.isCancel(significanceTypeInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    significanceType = significanceTypeInput;
    const urlInput = await clack2.text({
      message: "Link",
      validate: (value) => {
        if (!value) return "URL is required";
        if (!value.startsWith("http")) return "URL must start with http:// or https://";
        if (value.length > 500) return "URL must be less than 500 characters";
      }
    });
    if (clack2.isCancel(urlInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    url = urlInput;
    const impactInput = await clack2.text({
      message: "Impact (views, reads, attendees, etc.)",
      validate: (value) => {
        const num = Number(value);
        if (isNaN(num) || num < 1) return "Must be a number greater than 0";
      }
    });
    if (clack2.isCancel(impactInput)) {
      clack2.cancel("Operation cancelled.");
      process.exit(0);
    }
    impact = Number(impactInput);
    const shouldAddTags = await clack2.confirm({
      message: "Add tags? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(shouldAddTags) && shouldAddTags) {
      const selectedTags = [];
      let addingTags = true;
      while (addingTags) {
        const tagInput = await clack2.select({
          message: `Select a tag (${selectedTags.length} selected)`,
          options: [
            { value: "__done__", label: "\u2713 Done selecting tags" },
            ...VALID_TAGS.filter((t) => !selectedTags.includes(t)).map((t) => ({
              value: t,
              label: t
            }))
          ]
        });
        if (clack2.isCancel(tagInput) || tagInput === "__done__") {
          addingTags = false;
        } else {
          selectedTags.push(tagInput);
        }
      }
      if (selectedTags.length > 0) {
        tags = selectedTags;
      }
    }
    const additionalInfoInput = await clack2.text({
      message: "Additional information (optional)",
      validate: (value) => {
        if (value && value.length > 2e3)
          return "Additional information must be less than 2000 characters";
      }
    });
    if (!clack2.isCancel(additionalInfoInput) && additionalInfoInput) {
      additionalInfo = additionalInfoInput;
    }
    const privateInput = await clack2.confirm({
      message: "Do you want to make this activity private? (optional)",
      initialValue: false
    });
    if (!clack2.isCancel(privateInput)) {
      isPrivate = privateInput;
    }
  }
  if (!title || !description || !whyIsSignificant || !significanceType || !url || !impact) {
    console.error(
      chalk2.red(
        "Error: title, description, whyIsSignificant, significanceType, url, and impact are required"
      )
    );
    process.exit(1);
  }
  const data = {
    title,
    description,
    activityDate: date,
    whyIsSignificant,
    significanceType,
    activityUrl: url,
    metrics: {
      impact
    }
  };
  if (tags && tags.length > 0) data.tags = tags;
  if (additionalInfo) data.additionalInfo = additionalInfo;
  if (isPrivate !== void 0) data.private = isPrivate;
  return data;
}
export {
  add
};
//# sourceMappingURL=add-F4RVJDNN.js.map