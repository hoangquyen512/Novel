/** Phần "Đăng lên trang" ở trang Đổi ver: đổi tên xong thì gửi thẳng các chương lên, không cần tạo file. */
(function (global) {
  const { count, detail } = Owner;
  const $ = (id) => document.getElementById(id);
  let ready = false;
  let loading = null;
  let cover = null;

  function showNote(message) {
    $('publishNote').textContent = message;
    $('publishNote').hidden = !message;
  }

  /** Nối với phần đăng truyện. Chưa nối được thì trang vẫn đổi ver và tải HTML như cũ. */
  function connect() {
    if (ready) return Promise.resolve();
    loading ||= (async () => {
      try {
        if (!QinAuth.canPublish(await QinAuth.fetchMe())) throw new Error('Chưa mở được phiên đăng truyện. Đăng xuất rồi đăng nhập lại ở trang Quản trị.');
        const genres = await QinAuth.api('/genres');
        $('publishGenre').append(...genres.items.map((genre) => new Option(genre.name, genre.id)));
        ready = true;
        showNote('');
      } catch (error) {
        showNote('Chưa nối được với phần đăng truyện: ' + detail(error) + ' Bạn vẫn đổi ver và tải HTML được.');
      }
      $('publishAfter').disabled = !ready;
      $('publishAfter').checked = ready;
      $('publishFields').hidden = !ready;
      loading = null;
    })();
    return loading;
  }

  const wanted = () => ready && $('publishAfter').checked;

  /** Điền sẵn theo truyện vừa tải. */
  function fill(title) {
    $('publishTitle').value = String(title || '').slice(0, 100);
    $('publishGenre').value = '';
    $('publishStatus').value = 'ongoing';
    $('publishSummary').value = '';
    if (cover) cover.clear();
  }

  /** Trả về [lời nhắc, ô cần sửa] khi còn thiếu thông tin. */
  function problem() {
    if ($('publishTitle').value.trim().length < 3) return ['Tên truyện cần ít nhất 3 ký tự.', $('publishTitle')];
    if (!$('publishGenre').value) return ['Chọn thể loại để đăng truyện.', $('publishGenre')];
    return null;
  }

  async function pack(chapters) {
    const json = new Blob([JSON.stringify(chapters)], { type: 'application/json' });
    if (!global.CompressionStream) return json;
    return new Response(json.stream().pipeThrough(new CompressionStream('gzip'))).blob();
  }

  /** `slug`: truyện đã đăng từ lần đổi trước, để thay nội dung thay vì tạo truyện thứ hai. */
  async function send({ chapters, slug, key }) {
    const body = new FormData();
    body.set(
      'meta',
      JSON.stringify({
        title: $('publishTitle').value.trim(),
        summary: $('publishSummary').value.trim(),
        primaryGenreId: $('publishGenre').value,
        status: $('publishStatus').value,
        slug: slug || undefined,
      }),
    );
    body.set('content', await pack(chapters), 'chuong.json');
    if ($('publishCover').files[0]) body.set('cover', $('publishCover').files[0]);
    await QinAuth.ensureCsrf();
    return QinAuth.api('/publishing/text', { method: 'POST', body, headers: { 'Idempotency-Key': key } });
  }

  /** Những điều cần biết sau khi đăng, mỗi dòng một ý. */
  function notes(result) {
    const lines = [count(result.published) + ' chương đang công khai.'];
    if (result.leftAsDraft) lines.push(count(result.leftAsDraft) + ' chương dưới 50 ký tự được lưu nháp.');
    if (result.joined.length) {
      const names = result.joined.slice(0, 5).map((name) => '“' + name + '”').join(', ');
      lines.push('Gộp vào chương bên cạnh vì không có số chương riêng: ' + names + (result.joined.length > 5 ? '…' : '') + '.');
    }
    if (result.renumbered) lines.push('Số chương trong truyện bị lặp hoặc đảo nên đã đánh số lại từ 1.');
    return lines;
  }

  $('publishAfter').addEventListener('change', () => {
    $('publishFields').hidden = !$('publishAfter').checked;
  });
  cover = Owner.setupCover({ input: $('publishCover'), preview: $('publishCoverPreview'), label: $('publishCoverLabel'), onError: showNote });

  global.ToolPublish = { connect, wanted, fill, problem, send, notes };
})(window);
