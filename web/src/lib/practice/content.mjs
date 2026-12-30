// What the Interview practice page asks. The questions follow the ten on
// SOURCE_URL; the key points are reworded into a checklist, not copied.
// Ids are the keys of the saved progress, so never reuse or rename one.

/**
 * @typedef {"models" | "data" | "detection" | "deployment" | "robotics"} TopicId
 * @typedef {{ id: string, topic: TopicId, q: string, points: string[] }} Question
 * @typedef {{ id: string, topic: TopicId, title: string, level: "Easy" | "Medium", prompt: string, fn: string, starter: string, tests: { args: unknown[], want: unknown }[] }} Problem
 */

export const SOURCE_URL = "https://www.micro1.ai/interview-prep/computer-vision-engineer-interview-questions";

/** @type {{ id: TopicId, label: string }[]} */
export const TOPICS = [
  { id: "models", label: "Models" },
  { id: "data", label: "Data and images" },
  { id: "detection", label: "Detection and segmentation" },
  { id: "deployment", label: "Deployment" },
  { id: "robotics", label: "Robotics" },
];

/** Notes whose file names no topic, or one that isn't in TOPICS. */
export const OTHER_TOPIC = "other";

/** @type {Question[]} */
export const QUESTIONS = [
  {
    id: "q-architecture", topic: "models",
    q: "What do you weigh up when designing a deep learning architecture for large-scale image processing?",
    points: ["How much data there is, and how varied", "CNN, Transformer or a hybrid, and why", "Compute and memory limits", "Regularization and augmentation against overfitting", "A loss that matches the vision task"],
  },
  {
    id: "q-algorithm", topic: "models",
    q: "How do you choose a machine learning algorithm for a given vision problem?",
    points: ["Name the task: classification, detection or segmentation", "Size and quality of the data", "Accuracy against speed", "Whether anyone must interpret the result", "Whether a pre-trained model gets you most of the way"],
  },
  {
    id: "q-transfer", topic: "models",
    q: "What does transfer learning do for a computer vision project?",
    points: ["Starts from features learned on a large dataset", "Needs less labeled data", "Trains faster", "Fine-tune the later layers first, then unfreeze more if the domain differs"],
  },
  {
    id: "q-preprocessing", topic: "data",
    q: "Which preprocessing steps matter most before images reach a deep learning model?",
    points: ["Resize to a consistent input", "Normalize pixel values", "Augment: crop, flip, color jitter", "Denoise where the sensor needs it", "Clean the annotations too"],
  },
  {
    id: "q-imbalance", topic: "data",
    q: "How do you handle class imbalance in a vision dataset?",
    points: ["Augment the rare classes", "Focal or class-weighted loss", "Oversample rare, undersample common", "Generate synthetic samples", "Report per-class metrics, not one average"],
  },
  {
    id: "q-noisy", topic: "data",
    q: "How do you deal with noisy or corrupted images in a pipeline?",
    points: ["Denoise before inference", "Train with noise-like augmentation", "Detect and drop outliers", "Choose a model that degrades gracefully"],
  },
  {
    id: "q-segmentation", topic: "detection",
    q: "How do you evaluate an image segmentation algorithm?",
    points: ["IoU", "Dice coefficient", "Pixel accuracy, and why it misleads on small objects", "Boundary metrics", "Look at the failures yourself"],
  },
  {
    id: "q-realtime", topic: "detection",
    q: "What works for object detection in real time?",
    points: ["One-stage detectors such as YOLO or SSD", "A light backbone such as MobileNet", "Quantization that suits the hardware", "Run pipeline stages in parallel"],
  },
  {
    id: "q-inference", topic: "deployment",
    q: "How do you cut inference time and memory use in a deployed vision model?",
    points: ["Quantize", "Prune", "Swap in a lighter backbone", "Batch where latency allows", "Use the accelerator", "Check that data loading isn't the bottleneck"],
  },
  {
    id: "q-reproducible", topic: "deployment",
    q: "How do you keep vision experiments reproducible as they scale?",
    points: ["Version code and datasets together", "Log hyperparameters", "Fix random seeds", "Package the environment", "Use a pipeline that can rerun any experiment"],
  },
];

const BOXES = [[0, 0, 10, 10], [1, 1, 11, 11], [20, 20, 30, 30], [21, 21, 31, 31], [50, 50, 60, 60]];

/** @type {Problem[]} */
export const PROBLEMS = [
  {
    id: "p-iou", topic: "detection", title: "Intersection over union", level: "Easy", fn: "iou",
    prompt: "Two boxes are given as `[x1, y1, x2, y2]`. Return the area they share divided by the area they cover together. Boxes that only touch share nothing.",
    starter: "def iou(a, b):\n    # a and b are [x1, y1, x2, y2]\n    pass\n",
    tests: [
      { args: [[0, 0, 10, 10], [5, 5, 15, 15]], want: 0.14285714285714285 },
      { args: [[0, 0, 10, 10], [0, 0, 10, 10]], want: 1 },
      { args: [[0, 0, 5, 5], [6, 6, 9, 9]], want: 0 },
      { args: [[0, 0, 10, 10], [10, 0, 20, 10]], want: 0 },
      { args: [[0, 0, 10, 10], [2, 2, 4, 4]], want: 0.04 },
    ],
  },
  {
    id: "p-nms", topic: "detection", title: "Non-maximum suppression", level: "Medium", fn: "nms",
    prompt: "A detector returns `boxes` and one score per box. Go through the boxes from highest score to lowest and keep a box only if its IoU with every box already kept is at most `threshold`. Return the kept indices in the order you kept them.",
    starter: "def nms(boxes, scores, threshold):\n    # return a list of indices into boxes\n    pass\n",
    tests: [
      { args: [BOXES, [0.9, 0.8, 0.7, 0.95, 0.3], 0.5], want: [3, 0, 4] },
      { args: [BOXES, [0.9, 0.8, 0.7, 0.95, 0.3], 0.9], want: [3, 0, 1, 2, 4] },
      { args: [[[0, 0, 10, 10], [0, 4, 10, 14], [0, 8, 10, 18]], [0.9, 0.8, 0.7], 0.3], want: [0, 2] },
      { args: [[], [], 0.5], want: [] },
    ],
  },
  {
    id: "p-blobs", topic: "detection", title: "Count the blobs", level: "Medium", fn: "count_blobs",
    prompt: "A binary mask marks foreground pixels with 1. Return how many separate blobs it holds. Pixels join up, down, left and right, not diagonally.",
    starter: "def count_blobs(mask):\n    pass\n",
    tests: [
      { args: [[[1, 1, 0, 0], [0, 1, 0, 1], [0, 0, 0, 1], [1, 0, 0, 0]]], want: 3 },
      { args: [[[0, 0], [0, 0]]], want: 0 },
      { args: [[[1, 0], [0, 1]]], want: 2 },
      { args: [[[1, 1, 1], [1, 0, 1], [1, 1, 1]]], want: 1 },
    ],
  },
  {
    id: "p-conv", topic: "data", title: "Slide a kernel", level: "Medium", fn: "conv2d",
    prompt: "Slide `kernel` over `image` with stride 1 and no padding. At each position, multiply the overlapping values and add them up. Don't flip the kernel. Return the grid of sums.",
    starter: "def conv2d(image, kernel):\n    pass\n",
    tests: [
      { args: [[[1, 2, 3], [4, 5, 6], [7, 8, 9]], [[1, 0], [0, -1]]], want: [[-4, -4], [-4, -4]] },
      { args: [[[1, 2], [3, 4]], [[1, 1], [1, 1]]], want: [[10]] },
      { args: [[[0, 0, 1, 1], [0, 0, 1, 1], [0, 0, 1, 1]], [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]]], want: [[4, 4]] },
    ],
  },
  {
    id: "p-kalman", topic: "robotics", title: "One Kalman step", level: "Easy", fn: "kalman_step",
    prompt: "Track one value that is expected to stay put. Given the estimate `x`, its variance `p`, a measurement `z`, process noise `q` and measurement noise `r`, run one predict and one update. Return `[x, p]`.",
    starter: "def kalman_step(x, p, z, q, r):\n    # predict, then update\n    pass\n",
    tests: [
      { args: [0, 1, 10, 0, 1], want: [5, 0.5] },
      { args: [5, 2, 5, 1, 3], want: [5, 1.5] },
      { args: [0, 1, 10, 1, 2], want: [5, 1] },
    ],
  },
  {
    id: "p-path", topic: "robotics", title: "Shortest path on a grid map", level: "Medium", fn: "shortest_path",
    prompt: "In an occupancy grid, 0 is free and 1 is blocked. Return the fewest up, down, left or right moves from `start` to `goal`, both `[row, col]`, or -1 if there is no way through.",
    starter: "def shortest_path(grid, start, goal):\n    pass\n",
    tests: [
      { args: [[[0, 0, 0], [1, 1, 0], [0, 0, 0]], [0, 0], [2, 0]], want: 6 },
      { args: [[[0, 1], [1, 0]], [0, 0], [1, 1]], want: -1 },
      { args: [[[0, 0], [0, 0]], [1, 1], [1, 1]], want: 0 },
      { args: [[[0, 0, 0, 0], [0, 1, 1, 0], [0, 0, 0, 0]], [0, 0], [2, 3]], want: 5 },
    ],
  },
];
