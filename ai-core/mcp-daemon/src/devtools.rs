//! Developer actions: a React + Vite starter project with a blueprint folder of
//! mock components (Pragna's design), and freeing a port the user's own program
//! is holding. Both are typed actions that need the user's approval (see
//! os_control::policy); the project is written only inside $HOME.
use serde_json::{json, Value};
use std::fs;
use std::path::Path;
use std::process::Command;

const BLUEPRINT: &[(&str, &str)] = &[
    ("Button.jsx", "// Blueprint mock: a reusable button. Build on this.\nexport default function Button({ children, onClick, variant = 'primary' }) {\n  return (\n    <button className={'btn btn-' + variant} onClick={onClick}>\n      {children}\n    </button>\n  );\n}\n"),
    ("Card.jsx", "// Blueprint mock: a content card. Replace the placeholder markup.\nexport default function Card({ title, children }) {\n  return (\n    <section className=\"card\">\n      <h3 className=\"card-title\">{title}</h3>\n      <div className=\"card-body\">{children}</div>\n    </section>\n  );\n}\n"),
    ("useFetch.js", "// Blueprint mock: a tiny data-fetching hook. Wire it to your API.\nimport { useEffect, useState } from 'react';\n\nexport function useFetch(url) {\n  const [data, setData] = useState(null);\n  const [loading, setLoading] = useState(true);\n  const [error, setError] = useState(null);\n  useEffect(() => {\n    let alive = true;\n    fetch(url)\n      .then((r) => r.json())\n      .then((d) => { if (alive) { setData(d); setLoading(false); } })\n      .catch((e) => { if (alive) { setError(e); setLoading(false); } });\n    return () => { alive = false; };\n  }, [url]);\n  return { data, loading, error };\n}\n"),
    ("BLUEPRINT.md", "# Blueprint\n\nMock components OSAIMA scaffolded for you to build upon:\n\n- `Button.jsx`: reusable button with variants\n- `Card.jsx`: titled content card\n- `useFetch.js`: minimal data-fetching hook\n\nImport them from `src/blueprint/` and replace the placeholders.\n"),
];

fn safe_name(s: &str) -> String {
    let n: String = s.trim().chars().map(|c| if c.is_ascii_alphanumeric() || c == '-' || c == '_' { c.to_ascii_lowercase() } else { '-' }).collect();
    let n = n.trim_matches('-').to_string();
    if n.is_empty() { "my-app".into() } else { n }
}

fn write(p: &Path, s: &str) -> Result<(), String> {
    if let Some(d) = p.parent() {
        fs::create_dir_all(d).map_err(|e| e.to_string())?;
    }
    fs::write(p, s).map_err(|e| format!("{}: {}", p.display(), e))
}

fn scaffold_react(params: &Value) -> Result<Value, String> {
    let name = safe_name(params["name"].as_str().unwrap_or("my-app"));
    let location = params["location"].as_str().filter(|s| !s.trim().is_empty()).unwrap_or("~/projects");
    let base = crate::files::resolve(location)?; // inside $HOME, never key stores
    let root = base.join(&name);
    if root.exists() {
        return Err(format!("{} already exists; choose another name or folder", root.display()));
    }
    let about = params["purpose"].as_str().unwrap_or("").trim().to_string();
    let title = if about.is_empty() { name.clone() } else { format!("{} ({})", name, about) };
    write(&root.join("package.json"), &format!(
        "{{\n  \"name\": \"{}\",\n  \"private\": true,\n  \"version\": \"0.1.0\",\n  \"type\": \"module\",\n  \"scripts\": {{ \"dev\": \"vite\", \"build\": \"vite build\", \"preview\": \"vite preview\" }},\n  \"dependencies\": {{ \"react\": \"^18.3.1\", \"react-dom\": \"^18.3.1\" }},\n  \"devDependencies\": {{ \"@vitejs/plugin-react\": \"^4.3.1\", \"vite\": \"^5.4.0\" }}\n}}\n", name))?;
    write(&root.join("vite.config.js"), "import { defineConfig } from 'vite';\nimport react from '@vitejs/plugin-react';\n\nexport default defineConfig({ plugins: [react()] });\n")?;
    write(&root.join("index.html"), &format!("<!doctype html>\n<html lang=\"en\">\n  <head>\n    <meta charset=\"UTF-8\" />\n    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />\n    <title>{}</title>\n  </head>\n  <body>\n    <div id=\"root\"></div>\n    <script type=\"module\" src=\"/src/main.jsx\"></script>\n  </body>\n</html>\n", html_escape(&title)))?;
    write(&root.join("src/main.jsx"), "import React from 'react';\nimport ReactDOM from 'react-dom/client';\nimport App from './App.jsx';\n\nReactDOM.createRoot(document.getElementById('root')).render(<App />);\n")?;
    write(&root.join("src/App.jsx"), &format!("import Button from './blueprint/Button.jsx';\nimport Card from './blueprint/Card.jsx';\n\nexport default function App() {{\n  return (\n    <main>\n      <h1>{}</h1>\n      <Card title=\"Start here\">\n        <p>Components to build on are in src/blueprint/.</p>\n        <Button onClick={{() => alert('Hello from {}')}}>Try me</Button>\n      </Card>\n    </main>\n  );\n}}\n", html_escape(&title), name))?;
    write(&root.join(".gitignore"), "node_modules/\ndist/\n")?;
    for (f, body) in BLUEPRINT {
        write(&root.join("src/blueprint").join(f), body)?;
    }
    // npm install in the background when Node is present; otherwise say so
    let has_npm = Command::new("sh").args(["-c", "command -v npm"]).output().map(|o| o.status.success()).unwrap_or(false);
    if has_npm {
        let dir = root.clone();
        let n = name.clone();
        std::thread::spawn(move || {
            let ok = Command::new("npm").arg("install").current_dir(&dir).output().map(|o| o.status.success()).unwrap_or(false);
            crate::files::notify_user(&if ok { format!("{} is ready", n) } else { format!("npm install failed in {}", n) },
                &if ok { format!("cd {} && npm run dev", dir.display()) } else { "Check your internet connection and run npm install there.".into() });
        });
    }
    Ok(json!({ "created": root.to_string_lossy(), "name": name, "npm_install": has_npm,
               "files": ["package.json", "vite.config.js", "index.html", "src/main.jsx", "src/App.jsx", "src/blueprint/"] }))
}

fn html_escape(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('{', "").replace('}', "")
}

/// Stops the user's own program listening on a TCP port (SIGTERM).
fn kill_port(params: &Value) -> Result<Value, String> {
    let port = params["value"].as_u64().or_else(|| params["port"].as_u64()).filter(|p| (1..=65535).contains(p)).ok_or("which port?")?;
    // listening sockets on this port, from the kernel's own tables (works without ss)
    let hex = format!("{:04X}", port);
    let mut inodes = std::collections::HashSet::new();
    for table in ["/proc/net/tcp", "/proc/net/tcp6"] {
        for line in fs::read_to_string(table).unwrap_or_default().lines().skip(1) {
            let f: Vec<&str> = line.split_whitespace().collect();
            if f.len() > 9 && f[3] == "0A" && f[1].rsplit(':').next() == Some(hex.as_str()) {
                inodes.insert(format!("socket:[{}]", f[9]));
            }
        }
    }
    if inodes.is_empty() {
        return Ok(json!({ "port": port, "killed": [], "note": "nothing is listening on that port" }));
    }
    let me = unsafe { libc::getuid() };
    let mut killed = vec![];
    let mut foreign = false;
    let mut found = false;
    let mut ours = false;
    for entry in fs::read_dir("/proc").map_err(|e| e.to_string())?.flatten() {
        let Ok(pid) = entry.file_name().to_string_lossy().parse::<i32>() else { continue };
        let Ok(fds) = fs::read_dir(entry.path().join("fd")) else { continue };
        let holds = fds.flatten().any(|fd| fs::read_link(fd.path()).map(|l| inodes.contains(&l.to_string_lossy().to_string())).unwrap_or(false));
        if !holds { continue; }
        found = true;
        let own = fs::metadata(entry.path()).map(|m| std::os::unix::fs::MetadataExt::uid(&m) == me).unwrap_or(false);
        let name = fs::read_to_string(entry.path().join("comm")).unwrap_or_default().trim().to_string();
        if !own { foreign = true; continue; }
        if name.starts_with("osaima") || name == "mcp-daemon" || name == "llama-server" { ours = true; continue; }
        if unsafe { libc::kill(pid, libc::SIGTERM) } == 0 { killed.push(json!({ "pid": pid, "name": name })); }
    }
    let note = if !killed.is_empty() { "" } else if foreign { "the program on that port belongs to another user" } else if ours { "that port is used by OSAIMA itself" } else if !found { "I couldn't see which program holds that port" } else { "" };
    Ok(json!({ "port": port, "killed": killed, "note": note }))
}

pub fn perform(action: &str, op: &str, params: &Value) -> Result<Value, String> {
    match (action, op) {
        ("dev", "scaffold_react") => scaffold_react(params),
        ("process", "kill_port") => kill_port(params),
        _ => Err(format!("unknown developer action '{} {}'", action, op)),
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn names_are_safe() {
        assert_eq!(super::safe_name("Metro App!"), "metro-app");
        assert_eq!(super::safe_name("../../etc"), "etc");
        assert_eq!(super::safe_name(""), "my-app");
    }
}
