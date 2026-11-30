use serde::Serialize;
use std::{env, fs, path::{Path, PathBuf}, process::Command};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct GameLocation { game: String, detected: bool, path: Option<String>, mods_path: Option<String>, source: String }

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScannedEntry { name: String, path: String, is_directory: bool, size_bytes: u64, total_bytes: u64, file_count: u64, dll_files: Vec<String>, contains_manifest: bool, manifest_name: Option<String>, manifest_version: Option<String>, manifest_author: Option<String>, package_archive: bool, looks_like_mod: bool }

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct FolderScan { path: String, exists: bool, entries: Vec<ScannedEntry>, warning: Option<String> }

fn add_candidate(list: &mut Vec<PathBuf>, path: PathBuf) {
    if !list.iter().any(|p| p == &path) { list.push(path); }
}

fn steam_roots() -> Vec<PathBuf> {
    let mut roots = Vec::new();
    if let Some(p) = env::var_os("ProgramFiles(x86)") { add_candidate(&mut roots, PathBuf::from(p).join("Steam")); }
    if let Some(p) = env::var_os("LOCALAPPDATA") { add_candidate(&mut roots, PathBuf::from(p).join("Programs/Steam")); }
    if let Some(p) = env::var_os("USERPROFILE") { add_candidate(&mut roots, PathBuf::from(p).join("Steam")); }
    let known = roots.clone();
    for root in known {
        if let Ok(text) = fs::read_to_string(root.join("steamapps/libraryfolders.vdf")) {
            for line in text.lines() {
                let parts: Vec<&str> = line.trim().split('"').collect();
                if parts.len() >= 4 && parts[1] == "path" {
                    let value = parts[3].replace("\\\\", "\\");
                    add_candidate(&mut roots, PathBuf::from(value));
                }
            }        }
    }
    roots
}

fn find_steam_game(folder: &str) -> Option<PathBuf> {
    steam_roots().into_iter().map(|root| root.join("steamapps/common").join(folder)).find(|p| p.is_dir())
}

#[tauri::command]
fn detect_game_locations() -> Vec<GameLocation> {
    let bas = find_steam_game("Blade & Sorcery");
    let bonelab = find_steam_game("BONELAB");
    let bonelab_mods = env::var_os("USERPROFILE").map(PathBuf::from).map(|p| p.join("AppData/LocalLow/Stress Level Zero/BONELAB/Mods"));
    vec![
        GameLocation { game: "bas".into(), detected: bas.is_some(), mods_path: bas.as_ref().map(|p| p.join("BladeAndSorcery_Data/StreamingAssets/Mods").display().to_string()), path: bas.map(|p| p.display().to_string()), source: "Steam library scan".into() },
        GameLocation { game: "bonelab".into(), detected: bonelab.is_some(), path: bonelab.map(|p| p.display().to_string()), mods_path: bonelab_mods.as_ref().filter(|p| p.is_dir()).map(|p| p.display().to_string()), source: "Steam library + standard user Mods folder".into() }
    ]
}

fn inspect_tree(path: &Path, depth: usize, file_count: &mut u64, total_bytes: &mut u64, dll_files: &mut Vec<String>, contains_manifest: &mut bool, manifest_name: &mut Option<String>, manifest_version: &mut Option<String>, manifest_author: &mut Option<String>) {
    if depth >= 6 || *file_count >= 5000 { return; }
    let Ok(children) = fs::read_dir(path) else { return; };
    for child in children.flatten() {
        if *file_count >= 5000 { break; }
        let child_path = child.path();
        let Ok(metadata) = fs::symlink_metadata(&child_path) else { continue; };
        if metadata.file_type().is_symlink() { continue; }
        let name = child.file_name().to_string_lossy().to_string();
        let lower = name.to_ascii_lowercase();
        if matches!(lower.as_str(), "manifest.json" | "mod.json" | "manifest.xml" | "about.xml") {
            *contains_manifest = true;
            if manifest_name.is_none() && lower.ends_with(".json") {
                if let Ok(text) = fs::read_to_string(&child_path) {
                    if text.len() <= 131072 {
                        if let Ok(value) = serde_json::from_str::<serde_json::Value>(&text) {
                            let pick = |keys: &[&str]| keys.iter().find_map(|key| value.get(*key).and_then(|v| v.as_str()).map(str::to_owned));
                            *manifest_name = pick(&["name", "title", "modName"]);
                            *manifest_version = pick(&["version", "modVersion"]);
                            *manifest_author = pick(&["author", "authorName", "creator"]);
                        }
                    }
                }
            }
        }
        if metadata.is_file() {
            *file_count += 1;
            *total_bytes = (*total_bytes).saturating_add(metadata.len());
            if lower.ends_with(".dll") { dll_files.push(name); }
        } else if metadata.is_dir() {
            inspect_tree(&child_path, depth + 1, file_count, total_bytes, dll_files, contains_manifest, manifest_name, manifest_version, manifest_author);
        }
    }
}

#[tauri::command]
fn scan_mod_folder(path: String) -> Result<FolderScan, String> {
    let folder = PathBuf::from(path.trim());
    if !folder.is_absolute() { return Err("Choose an absolute folder path.".into()); }
    if !folder.exists() {
        return Ok(FolderScan { path: folder.display().to_string(), exists: false, entries: vec![], warning: Some("Folder does not exist. No files were changed.".into()) });
    }
    if !folder.is_dir() { return Err("The selected path is not a folder.".into()); }
    let mut entries = Vec::new();
    for item in fs::read_dir(&folder).map_err(|e| format!("Cannot read folder: {e}"))? {
        let item = item.map_err(|e| format!("Cannot read folder entry: {e}"))?;
        let path = item.path();
        let metadata = fs::symlink_metadata(&path).map_err(|e| format!("Cannot read file metadata: {e}"))?;
        if metadata.file_type().is_symlink() { continue; }
        let is_directory = metadata.is_dir();
        let mut file_count = if metadata.is_file() { 1 } else { 0 };
        let mut total_bytes = if metadata.is_file() { metadata.len() } else { 0 };
        let mut dll_files = Vec::new();
        let mut contains_manifest = false;
        let mut manifest_name = None;
        let mut manifest_version = None;
        let mut manifest_author = None;
        if is_directory {
            inspect_tree(&path, 0, &mut file_count, &mut total_bytes, &mut dll_files, &mut contains_manifest, &mut manifest_name, &mut manifest_version, &mut manifest_author);
        }
        let extension = path.extension().and_then(|v| v.to_str()).unwrap_or("").to_ascii_lowercase();
        let package_archive = !is_directory && matches!(extension.as_str(), "zip" | "7z" | "rar");
        let looks_like_mod = is_directory && (contains_manifest || file_count > 0);
        entries.push(ScannedEntry {
            name: item.file_name().to_string_lossy().into_owned(), path: path.display().to_string(), is_directory,
            size_bytes: if metadata.is_file() { metadata.len() } else { 0 }, total_bytes, file_count, dll_files,
            contains_manifest, manifest_name, manifest_version, manifest_author, package_archive, looks_like_mod,
        });
    }
    entries.sort_by_key(|entry| entry.name.to_lowercase());

    Ok(FolderScan { path: folder.display().to_string(), exists: true, entries, warning: None })
}


#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ArchiveEntry { path: String, size_bytes: u64, compressed_bytes: u64, is_directory: bool }

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct ArchiveInspection { archive_path: String, entry_count: usize, total_uncompressed_bytes: u64, entries: Vec<ArchiveEntry>, warnings: Vec<String> }

#[tauri::command]
fn inspect_mod_archive(path: String) -> Result<ArchiveInspection, String> {
    let archive_path = PathBuf::from(path.trim());
    if !archive_path.is_absolute() { return Err("Choose an absolute archive path.".into()); }
    if archive_path.extension().and_then(|v| v.to_str()).map(|v| v.eq_ignore_ascii_case("zip")) != Some(true) {
        return Err("Only ZIP archives can be inspected in this build. 7Z and RAR are not supported yet.".into());
    }
    let file = fs::File::open(&archive_path).map_err(|e| format!("Cannot open archive: {e}"))?;
    let mut archive = zip::ZipArchive::new(file).map_err(|e| format!("Invalid or unsupported ZIP archive: {e}"))?;
    if archive.len() > 10000 { return Err("Archive contains more than 10,000 entries; inspection stopped for safety.".into()); }
    let mut entries = Vec::new();
    let mut warnings = Vec::new();
    let mut total = 0u64;
    for index in 0..archive.len() {
        let entry = archive.by_index(index).map_err(|e| format!("Cannot read ZIP entry: {e}"))?;
        let Some(relative) = entry.enclosed_name() else {
            warnings.push(format!("Unsafe path rejected: {}", entry.name()));
            continue;
        };
        if entry.unix_mode().map(|mode| mode & 0o170000 == 0o120000).unwrap_or(false) {
            warnings.push(format!("Symbolic link skipped: {}", entry.name()));
            continue;
        }
        if relative.components().any(|component| !matches!(component, std::path::Component::Normal(_))) {
            warnings.push(format!("Non-normal path rejected: {}", entry.name()));
            continue;
        }
        total = total.saturating_add(entry.size());
        if total > 2 * 1024 * 1024 * 1024 {
            return Err("Archive expands beyond the 2 GiB safety limit.".into());
        }
        if entry.size() > 512 * 1024 * 1024 {
            warnings.push(format!("Large file flagged (over 512 MiB): {}", entry.name()));
        }
        entries.push(ArchiveEntry {
            path: relative.to_string_lossy().replace('\\', "/"),
            size_bytes: entry.size(),
            compressed_bytes: entry.compressed_size(),
            is_directory: entry.is_dir(),
        });
    }
    if entries.is_empty() { return Err("No safe files were found in this archive.".into()); }
    if warnings.is_empty() { warnings.push("Archive paths passed basic safety checks. No files have been installed or changed.".into()); }
    Ok(ArchiveInspection { archive_path: archive_path.display().to_string(), entry_count: entries.len(), total_uncompressed_bytes: total, entries, warnings })
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    if !url.starts_with("https://") {
        return Err("Only secure HTTPS links can be opened externally.".into());
    }
    Command::new("rundll32.exe")
        .args(["url.dll,FileProtocolHandler", url.as_str()])
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("Could not open the external link: {e}"))
}

#[tauri::command]
fn app_data_directory() -> Result<String, String> {
    let base = env::var_os("APPDATA").ok_or("Windows APPDATA directory is unavailable")?;
    let path = Path::new(&base).join("MMVR");
    fs::create_dir_all(&path).map_err(|e| format!("Cannot create MMVR data folder: {e}"))?;
    Ok(path.display().to_string())
}

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![detect_game_locations, scan_mod_folder, inspect_mod_archive, app_data_directory, open_external_url])
        .run(tauri::generate_context!())
        .expect("error while running MMVR desktop app");
}
