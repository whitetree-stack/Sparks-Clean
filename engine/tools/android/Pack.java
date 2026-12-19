// Puts the web build into the Android app shell and signs the result (called by tools/apk.mjs).
//
//   java -cp apksig.jar Pack.java <shell.apk> <www folder> <out.apk> <keystore.p12> <password>
//
// Pictures, sound and fonts are stored as they are (already compressed, and Android can stream them); text is
// deflated. Stored files start on 4-byte boundaries, as Android wants (zipalign's job); apksig then adds the v2
// signature (Android 7 and up) without moving them.

import com.android.apksig.ApkSigner;

import java.io.*;
import java.nio.file.*;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.*;
import java.util.zip.*;

public class Pack {
    private static final Set<String> STORED = Set.of("webp", "png", "jpg", "jpeg", "ogg", "opus", "mp3", "webm", "mp4", "woff2", "woff");

    public static void main(String[] args) throws Exception {
        File shell = new File(args[0]), www = new File(args[1]), out = new File(args[2]), keys = new File(args[3]);
        char[] password = args[4].toCharArray();
        File unsigned = new File(out.getPath() + ".unsigned");

        try (ZipFile in = new ZipFile(shell);
             Counting counted = new Counting(new BufferedOutputStream(new FileOutputStream(unsigned)));
             ZipOutputStream zip = new ZipOutputStream(counted)) {
            for (Enumeration<? extends ZipEntry> e = in.entries(); e.hasMoreElements(); ) {
                ZipEntry entry = e.nextElement();
                if (entry.getName().startsWith("META-INF/") && !entry.getName().startsWith("META-INF/com/")) continue;
                byte[] data = in.getInputStream(entry).readAllBytes();
                add(zip, counted, entry.getName(), data, entry.getMethod() == ZipEntry.STORED);
            }
            Path root = www.toPath();
            List<Path> files = new ArrayList<>();
            try (var walk = Files.walk(root)) { walk.filter(Files::isRegularFile).sorted().forEach(files::add); }
            for (Path f : files) {
                String rel = root.relativize(f).toString().replace(File.separatorChar, '/');
                String ext = rel.substring(rel.lastIndexOf('.') + 1).toLowerCase();
                add(zip, counted, "assets/www/" + rel, Files.readAllBytes(f), STORED.contains(ext));
            }
        }

        KeyStore store = KeyStore.getInstance("PKCS12");
        try (InputStream s = new FileInputStream(keys)) { store.load(s, password); }
        String alias = store.aliases().nextElement();
        PrivateKey key = (PrivateKey) store.getKey(alias, password);
        X509Certificate cert = (X509Certificate) store.getCertificate(alias);
        ApkSigner.SignerConfig signer = new ApkSigner.SignerConfig.Builder("sparks", key, List.of(cert)).build();
        new ApkSigner.Builder(List.of(signer))
            .setInputApk(unsigned).setOutputApk(out).setMinSdkVersion(26)
            .setV1SigningEnabled(false).setV2SigningEnabled(true) // v1 (jar signing) is only for Android 6 and older
            .build().sign();
        unsigned.delete();
    }

    /** Counts the bytes written, so each stored file's start can be lined up. */
    private static class Counting extends FilterOutputStream {
        long count;
        Counting(OutputStream out) { super(out); }
        @Override public void write(int b) throws IOException { out.write(b); count++; }
        @Override public void write(byte[] b, int off, int len) throws IOException { out.write(b, off, len); count += len; }
    }

    private static void add(ZipOutputStream zip, Counting counted, String name, byte[] data, boolean stored) throws IOException {
        ZipEntry entry = new ZipEntry(name);
        entry.setTime(631152000000L + 43200000L); // noon, 1 Jan 1990: the same bytes every build, in any time zone
        if (stored) {
            // zipalign's padding field (id 0xD935: the alignment, then zeros) sized so the data starts on 4 bytes
            zip.flush();
            long header = counted.count + 30 + name.getBytes(java.nio.charset.StandardCharsets.UTF_8).length + 6;
            int pad = (int) ((4 - header % 4) % 4);
            byte[] extra = new byte[6 + pad];
            extra[0] = 0x35; extra[1] = (byte) 0xD9; extra[2] = (byte) (2 + pad); extra[4] = 4;
            entry.setExtra(extra);
            CRC32 crc = new CRC32();
            crc.update(data);
            entry.setMethod(ZipEntry.STORED);
            entry.setSize(data.length);
            entry.setCompressedSize(data.length);
            entry.setCrc(crc.getValue());
        } else entry.setMethod(ZipEntry.DEFLATED);
        zip.putNextEntry(entry);
        zip.write(data);
        zip.closeEntry();
    }
}
