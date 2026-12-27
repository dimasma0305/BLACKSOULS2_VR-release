use naga::{back::wgsl, front::glsl, valid, ShaderStage};
use std::cell::RefCell;

thread_local! {
    static CODE: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}
fn translate(source: &str, stage: ShaderStage) -> Result<String, String> {
    let module = glsl::Frontend::default()
        .parse(&glsl::Options::from(stage), source)
        .map_err(|e| e.emit_to_string(source))?;
    let info = valid::Validator::new(valid::ValidationFlags::all(), valid::Capabilities::empty())
        .validate(&module)
        .map_err(|e| e.emit_to_string(source))?;
    wgsl::write_string(&module, &info, wgsl::WriterFlags::empty()).map_err(|e| e.to_string())
}

#[no_mangle]
pub extern "C" fn input(size: usize) -> *mut u8 {
    CODE.with(|b| {
        let mut v = b.borrow_mut();
        v.resize(size, 0);
        v.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn output() -> *const u8 {
    CODE.with(|b| b.borrow().as_ptr())
}
#[no_mangle]
pub extern "C" fn compile(fragment: bool) -> i32 {
    CODE.with(|b| {
        let mut v = b.borrow_mut();
        let src = std::str::from_utf8(&v).unwrap_or_default();
        let stage = if fragment {
            ShaderStage::Fragment
        } else {
            ShaderStage::Vertex
        };
        let (result, sign) = match translate(src, stage) {
            Ok(code) => (code, 1),
            Err(msg) => (msg, -1),
        };
        *v = result.into_bytes();
        sign * v.len() as i32
    })
}
