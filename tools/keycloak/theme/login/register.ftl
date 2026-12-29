<#import "template.ftl" as layout>
<#import "register-commons.ftl" as registerCommons>
<@layout.registrationLayout displayInfo=true displayMessage=!messagesPerField.existsError('firstName','lastName','email','username','password','password-confirm','termsAccepted'); section>
    <#if section = "header">
        ${msg("registerTitle")}
    <#elseif section = "form">
        <form id="kc-register-form" action="${url.registrationAction}" method="post">
            <#assign accountType = register.formData['user.attributes.flashtixAccountType']!'client'>
            <div class="field">
                <label for="account-type" class="label">Type de compte</label>
                <select class="input" id="account-type" name="user.attributes.flashtixAccountType"
                        aria-describedby="account-type-help" required>
                    <option value="client"<#if accountType != 'organizer'> selected</#if>>Client</option>
                    <option value="organizer"<#if accountType == 'organizer'> selected</#if>>Organisateur</option>
                </select>
                <p class="hint" id="account-type-help">L’accès organisateur nécessite une validation par un administrateur.</p>
            </div>
            <div class="pair">
                <@layout.field name="firstName" label=msg("firstName") value=(register.formData.firstName!'') autocomplete="given-name" autofocus=true/>
                <@layout.field name="lastName" label=msg("lastName") value=(register.formData.lastName!'') autocomplete="family-name"/>
            </div>
            <@layout.field name="email" label=msg("email") type="email" value=(register.formData.email!'') autocomplete="email" hint="Your tickets are sent here."/>
            <#if !realm.registrationEmailAsUsername>
                <@layout.field name="username" label=msg("username") value=(register.formData.username!'') autocomplete="username"/>
            </#if>
            <#if passwordRequired??>
                <@layout.field name="password" label=msg("password") type="password" autocomplete="new-password" hint="At least 8 characters."/>
                <@layout.field name="password-confirm" label=msg("passwordConfirm") type="password" autocomplete="new-password"/>
            </#if>
            <@registerCommons.termsAcceptance/>
            <#if recaptchaRequired??>
                <div class="g-recaptcha" data-size="compact" data-sitekey="${recaptchaSiteKey}"></div>
            </#if>
            <button class="btn" type="submit">${msg("doRegister")}</button>
        </form>
        <script type="module" src="${url.resourcesPath}/js/passwordVisibility.js"></script>
    <#elseif section = "info">
        <p><a href="${url.loginUrl}">${msg("backToLogin")}</a></p>
    </#if>
</@layout.registrationLayout>
