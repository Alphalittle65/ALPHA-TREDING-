// Drawing tool catalog + geometry model. Each tool has a real interaction kind.
export type DrawingCategory = "Cursors" | "Lines" | "Channels" | "Fibonacci" | "Shapes" | "Patterns" | "Measurement" | "Annotations" | "Brushes";
export type ToolKind = "cursor" | "crosshair" | "dot" | "arrow" | "eraser" | "select" | "multiselect"
  | "line" | "ray" | "extended" | "hline" | "vline" | "crossline"
  | "channel" | "rect" | "ellipse" | "circle" | "triangle" | "polyline" | "polygon" | "path" | "curve" | "arc"
  | "fib" | "text" | "note" | "callout" | "brush" | "highlighter" | "measure" | "longpos" | "shortpos" | "forecast";

export interface DrawingTool { id: string; name: string; category: DrawingCategory; kind: ToolKind; pro?: boolean; }

const T = (id: string, name: string, category: DrawingCategory, kind: ToolKind, pro = false): DrawingTool => ({ id, name, category, kind, pro });

export const DRAWING_TOOLS: DrawingTool[] = [
  // Cursors
  T("crosshair", "Crosshair", "Cursors", "crosshair"),
  T("dot", "Dot", "Cursors", "dot"),
  T("arrow", "Arrow", "Cursors", "arrow"),
  T("eraser", "Eraser", "Cursors", "eraser"),
  T("select", "Select", "Cursors", "select"),
  T("multiselect", "Multi-Select", "Cursors", "multiselect"),
  // Lines
  T("trend", "Trend Line", "Lines", "line"),
  T("extended", "Extended Line", "Lines", "extended"),
  T("ray", "Ray", "Lines", "ray"),
  T("hline", "Horizontal Line", "Lines", "hline"),
  T("hray", "Horizontal Ray", "Lines", "ray"),
  T("vline", "Vertical Line", "Lines", "vline"),
  T("crossline", "Cross Line", "Lines", "crossline"),
  T("info", "Info Line", "Lines", "line"),
  // Channels
  T("parallel", "Parallel Channel", "Channels", "channel"),
  T("disjoint", "Disjoint Channel", "Channels", "channel"),
  T("pitchfork", "Pitchfork", "Channels", "channel"),
  T("schiff", "Schiff Pitchfork", "Channels", "channel"),
  T("modschiff", "Modified Schiff", "Channels", "channel"),
  T("inside", "Inside Pitchfork", "Channels", "channel"),
  T("regression", "Regression Trend", "Channels", "channel"),
  T("flattop", "Flat Top/Bottom", "Channels", "channel"),
  // Fibonacci
  T("fib", "Fib Retracement", "Fibonacci", "fib"),
  T("fibe", "Trend-Based Fib Extension", "Fibonacci", "fib"),
  T("fibp", "Fib Projection", "Fibonacci", "fib"),
  T("fibc", "Fib Channel", "Fibonacci", "fib"),
  T("fibt", "Fib Time Zone", "Fibonacci", "fib"),
  T("fibs", "Fib Speed Resistance Arcs", "Fibonacci", "fib"),
  T("fibw", "Fib Wedge", "Fibonacci", "fib"),
  T("fibci", "Fib Circles", "Fibonacci", "fib"),
  T("fibsp", "Fib Spiral", "Fibonacci", "fib"),
  T("fibf", "Fib Fans", "Fibonacci", "fib"),
  T("gann", "Gann Fan", "Fibonacci", "fib"),
  T("gannsq", "Gann Square", "Fibonacci", "fib"),
  T("gannbox", "Gann Box", "Fibonacci", "fib"),
  // Shapes
  T("rect", "Rectangle", "Shapes", "rect"),
  T("rotrect", "Rotated Rectangle", "Shapes", "rect"),
  T("ellipse", "Ellipse", "Shapes", "ellipse"),
  T("circle", "Circle", "Shapes", "circle"),
  T("triangle", "Triangle", "Shapes", "triangle"),
  T("polyline", "Polyline", "Shapes", "polyline"),
  T("polygon", "Polygon", "Shapes", "polygon"),
  T("path", "Path", "Shapes", "path"),
  T("curve", "Curve", "Shapes", "curve"),
  T("arc", "Arc", "Shapes", "arc"),
  // Patterns
  T("abcd", "ABCD Pattern", "Patterns", "path"),
  T("xabcd", "XABCD Pattern", "Patterns", "path"),
  T("cypher", "Cypher Pattern", "Patterns", "path"),
  T("hs", "Head & Shoulders", "Patterns", "path"),
  T("ei", "Elliott Impulse", "Patterns", "path"),
  T("ec", "Elliott Correction", "Patterns", "path"),
  T("et", "Elliott Triangle", "Patterns", "path"),
  T("edc", "Elliott Double Combo", "Patterns", "path"),
  T("etc", "Elliott Triple Combo", "Patterns", "path"),
  T("threed", "Three Drives", "Patterns", "path"),
  T("tri", "Triangle Pattern", "Patterns", "path"),
  T("cyclic", "Cyclic Lines", "Patterns", "path"),
  T("timecyc", "Time Cycles", "Patterns", "path"),
  T("sine", "Sine Line", "Patterns", "curve"),
  // Measurement
  T("prange", "Price Range", "Measurement", "measure"),
  T("drange", "Date Range", "Measurement", "measure"),
  T("dprange", "Date & Price Range", "Measurement", "measure"),
  T("longpos", "Long Position", "Measurement", "longpos", true),
  T("shortpos", "Short Position", "Measurement", "shortpos", true),
  T("forecast", "Forecast", "Measurement", "forecast", true),
  T("barspat", "Bars Pattern", "Measurement", "measure"),
  T("ghost", "Ghost Feed", "Measurement", "measure", true),
  T("fixedrange", "Fixed Range Volume Profile", "Measurement", "measure", true),
  // Annotations
  T("text", "Text", "Annotations", "text"),
  T("anchored", "Anchored Text", "Annotations", "text"),
  T("note", "Note", "Annotations", "note"),
  T("callout", "Callout", "Annotations", "callout"),
  T("plabel", "Price Label", "Annotations", "text"),
  T("pnote", "Price Note", "Annotations", "note"),
  T("amarker", "Arrow Marker", "Annotations", "arrow"),
  T("flag", "Flag", "Annotations", "note"),
  T("icon", "Icon", "Annotations", "note"),
  T("image", "Image Annotation", "Annotations", "note", true),
  // Brushes
  T("brush", "Brush", "Brushes", "brush"),
  T("highlighter", "Highlighter", "Brushes", "highlighter"),
  T("barrow", "Arrow", "Brushes", "arrow"),
  T("bamarker", "Arrow Marker", "Brushes", "arrow"),
  T("bpath", "Path", "Brushes", "path"),
  T("freehand", "Freehand", "Brushes", "brush"),
];

export const DRAWING_CATEGORIES: DrawingCategory[] = ["Cursors","Lines","Channels","Fibonacci","Shapes","Patterns","Measurement","Annotations","Brushes"];

export interface DrawingObject {
  id: string;
  tool: string;
  kind: ToolKind;
  points: { time: number; price: number }[]; // logical coords
  style: { color: string; width: number; lineStyle: number; fill?: string; text?: string; opacity?: number };
  hidden?: boolean;
  locked?: boolean;
}