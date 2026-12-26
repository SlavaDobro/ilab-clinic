<?php
/**
 * The tab «Специалисты → Подключение записи»: the code of the online booking for all the doctors at once (inc/booking.php).
 *
 * @package IlabHome
 */

defined( 'ABSPATH' ) || exit;

function ilh_booking_fields() {
	return array(
		ilh_f(
			'who',
			'Кто видит подключённую запись',
			'select',
			array(
				'opts' => array(
					'editors' => 'Только вошедшие в админку',
					'all'     => 'Все посетители',
				),
				'help' => 'Сначала проверьте запись сами, потом откройте её всем. Пока открыто только вошедшим, пациенты видят страницы как раньше.',
			)
		),
		ilh_f( 'block', 'Блок записи на странице врача', 'code', array( 'help' => 'Один код на всех врачей. Вместо {{code}} сайт подставит код врача из списка ниже. Есть и другие подстановки: {{id}} — адрес страницы без .html, {{name}} — ФИО, {{url}} — ссылка на страницу, {{dcode}} — номер врача в Инфоклинике. Подойдёт HTML, скрипт или шорткод WordPress.' ) ),
		ilh_f( 'link', 'Ссылка на запись, если блока нет', 'text', array( 'help' => 'Подстановки те же, например https://example.ru/zapis?doctor={{code}}. На странице врача будет кнопка с этой ссылкой.' ) ),
		ilh_f( 'codes', 'Коды врачей', 'code', array( 'help' => 'Врач на строку, столбцы через точку с запятой или табуляцию, можно вставить из Excel. Первый столбец — адрес страницы врача или ФИО, последний — код.' ) ),
		ilh_f( 'script', 'Общий код для всех новых страниц', 'code', array( 'help' => 'Выводится один раз перед </body>: на главной, в каталоге, на страницах врачей и «МРТ и КТ».' ) ),
		ilh_f( 'keep', 'Какие скрипты и стили не отключать', 'lines', array( 'help' => 'Новые страницы отключают скрипты и стили темы и других плагинов. Если запись ставится своим плагином, впишите часть имени или адреса его файлов, например medbi. По одной на строку.' ) ),
	);
}

/** Saves the tab; the caller has checked the nonce. */
function ilh_booking_save() {
	if ( ! current_user_can( 'unfiltered_html' ) ) {
		wp_die( 'Код записи может менять только администратор сайта.', 'Не сохранено', array( 'back_link' => true ) );
	}
	$set    = ilh_booking_set();
	$posted = ilh_posted();
	foreach ( ilh_booking_fields() as $f ) {
		$set[ $f['key'] ] = ilh_clean( $f, $posted[ $f['key'] ] ?? null, $set[ $f['key'] ] );
	}
	update_option( 'ilab_booking', $set );
}

function ilh_booking_tab() {
	if ( ! current_user_can( 'unfiltered_html' ) ) {
		echo '<p>Этот раздел может менять только администратор сайта.</p>';
		return;
	}
	$set   = ilh_booking_set();
	$codes = ilh_booking_codes( $set['codes'] );
	$docs  = ilh_doctors();
	$list  = array();
	$ready = 0;
	$first = '';
	foreach ( array_keys( $docs ) as $id ) {
		$doc    = ilh_doctor( $id );
		$who    = ilh_booking_doctor( $doc );
		$list[] = $id . '.html;' . $doc['name'] . ';' . $who['dcode'];
		if ( '' !== trim( (string) ( $doc['widget'] ?? '' ) ) || '' !== ilh_booking_fill( $set['block'], $who, 'esc_attr' ) || '' !== ilh_booking_fill( $set['link'], $who, 'rawurlencode' ) ) {
			++$ready;
			$first = '' === $first ? $id : $first;
		}
	}
	sort( $list );
	ilh_doctors_form_open( array( 'tab' => 'booking' ) );
	echo '<p class="ilh-intro">Раздел для разработчика онлайн-записи. Код вставляется один раз и появляется на странице каждого врача, у которого есть всё нужное для подстановки. Пока запись подключена, придуманного времени на сайте нет: у остальных врачей видны телефон и ссылка на расписание.</p>';
	printf(
		'<p><b>Запись подключена у врачей: %d из %d.</b>%s</p>',
		(int) $ready,
		count( $docs ),
		'' === $first ? '' : ' <a href="' . esc_url( home_url( '/' . $first . '.html#booking' ) ) . '" target="_blank">Проверить на странице врача</a>'
	);
	if ( $codes['bad'] ) {
		echo '<div class="notice notice-warning inline"><p>Не удалось понять строки в списке кодов: ' . count( $codes['bad'] ) . '. Проверьте адрес страницы или ФИО врача и код в последнем столбце.</p><ul><li>' . implode( '</li><li>', array_map( 'esc_html', array_slice( $codes['bad'], 0, 20 ) ) ) . '</li></ul></div>';
	}
	foreach ( ilh_booking_fields() as $f ) {
		ilh_field( $f, 'ilh[' . $f['key'] . ']', $set[ $f['key'] ] );
	}
	echo '<details class="ilh-part"><summary>Список всех врачей для заполнения кодов</summary><p class="description" id="ilh-doc-list">Адрес страницы, ФИО, номер в Инфоклинике, если он известен. Замените последний столбец своими кодами и вставьте список в поле «Коды врачей».</p>';
	echo '<textarea class="large-text code" rows="12" readonly aria-label="Список врачей" aria-describedby="ilh-doc-list">' . esc_textarea( implode( "\n", $list ) ) . '</textarea></details>';
	echo '<h2>Для своего скрипта</h2><ul class="ul-disc"><li>Данные врача и коды: <code>window.ilabBooking</code> (page, doctor, codes).</li><li>Кнопки «Записаться»: ссылки с атрибутом <code>data-booking</code>, на карточках и странице врача ещё <code>data-doctor</code> с адресом страницы. Карточки перерисовываются при поиске, поэтому слушайте клик на <code>document</code>.</li><li>Фильтры WordPress: <code>ilab_booking_html</code> (блок врача) и <code>ilab_home_keep_asset</code> (не отключать файл).</li></ul>';
	echo '<input type="hidden" name="ilh_end" value="1"><p class="submit ilh-submit"><button type="submit" class="button button-primary">Сохранить</button></p></form>';
}
