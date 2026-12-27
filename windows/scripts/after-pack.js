// Sets the PPR Live icon and version details on PPR Live.exe after packaging.
// Uses resedit (pure JavaScript), so the Windows build can be made on any OS
// without Wine.
const fs = require('fs');
const path = require('path');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const ResEdit = await import('resedit');
  const { NtExecutable, NtExecutableResource, Resource, Data } = ResEdit;

  const pkg = context.packager.appInfo;
  const exePath = path.join(context.appOutDir, `${pkg.productFilename}.exe`);
  const icoPath = path.join(context.packager.projectDir, 'build', 'icon.ico');

  const exe = NtExecutable.from(fs.readFileSync(exePath));
  const res = NtExecutableResource.from(exe);

  // Replace the default Electron icon.
  const iconFile = Data.IconFile.from(fs.readFileSync(icoPath));
  const groups = Resource.IconGroupEntry.fromEntries(res.entries);
  const groupId = groups.length ? groups[0].id : 1;
  const lang = groups.length ? groups[0].lang : 1033;
  Resource.IconGroupEntry.replaceIconsForResource(
    res.entries, groupId, lang, iconFile.icons.map(i => i.data)
  );

  // Version details shown in Properties > Details and Task Manager.
  const [vi] = Resource.VersionInfo.fromEntries(res.entries);
  const version = pkg.version.split('.').map(Number);
  while (version.length < 4) version.push(0);
  vi.setFileVersion(...version, 1033);
  vi.setProductVersion(...version, 1033);
  vi.setStringValues({ lang: 1033, codepage: 1200 }, {
    FileDescription: 'PPR Live',
    ProductName: 'PPR Live',
    CompanyName: 'Primetime Power Radio',
    LegalCopyright: '© 2026 Primetime Power Radio',
    OriginalFilename: `${pkg.productFilename}.exe`,
    InternalName: 'PPR Live',
    FileVersion: pkg.version,
    ProductVersion: pkg.version
  });
  vi.outputToResourceEntries(res.entries);

  res.outputResource(exe);
  fs.writeFileSync(exePath, Buffer.from(exe.generate()));
  console.log('  • set PPR Live icon and version info on', path.basename(exePath));
};
