use tauri::{PhysicalPosition, PhysicalSize, WebviewWindow};

pub const cardsRoom: (f64, f64) = (1000.0, 760.0);

pub fn put(window: &WebviewWindow, place: &str) {
    let Some(screen) = window.primary_monitor().ok().flatten() else { return };
    let (area, scale) = (screen.work_area(), screen.scale_factor());
    let (roomWide, roomTall) = (f64::from(area.size.width), f64::from(area.size.height));
    let (wide, tall) = ((cardsRoom.0 * scale).min(roomWide), (cardsRoom.1 * scale).min(roomTall));
    let across = if place.ends_with("Left") { 0.0 } else if place == "middle" { 0.5 } else { 1.0 };
    let down = if place.starts_with("bottom") { 1.0 } else if place == "middle" { 0.5 } else { 0.0 };
    let size = PhysicalSize::new(wide.round() as u32, tall.round() as u32);
    let at = PhysicalPosition::new(area.position.x + ((roomWide - wide) * across).round() as i32, area.position.y + ((roomTall - tall) * down).round() as i32);
    if window.inner_size().is_ok_and(|now| now != size) {
        let _ = window.set_size(size);
    }
    if window.outer_position().is_ok_and(|now| now != at) {
        let _ = window.set_position(at);
    }
}
